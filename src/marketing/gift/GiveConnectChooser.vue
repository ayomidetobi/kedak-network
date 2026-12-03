<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import SkeletonText from '../../components/skeletons/SkeletonText.vue'
import QuantityStepper from '../../modules/shop/components/QuantityStepper.vue'
import { GIFT_LIMITS, type GiftOffer, type GiftPlan, type Money } from '../../modules/shop/types'
import { formatMoney } from '../../modules/shop/utils'
import { useAuthStore } from '../../stores/auth'
import { monthsLabel, planName, seatsLabel } from './gift'
import { EMAIL_PATTERN, loadGiftChoice, saveGiftChoice } from './giftChoice'

/**
 * "Give Kedak Connect" on the Gift page: Pro | Team tabs (only plans with active offers), the
 * lengths as cards (price from the API in the store currency; Team prices are per seat, with a
 * seat stepper and the live total), the recipient (name, email, message) and "Continue to
 * payment" -> /gift/checkout. No account is needed to buy. The choice is kept for this tab
 * (sessionStorage), so coming back to change it restores it.
 */
const props = withDefaults(defineProps<{ offers?: GiftOffer[]; loading?: boolean }>(), {
  offers: () => [],
  loading: false,
})

const router = useRouter()
const auth = useAuthStore()

const PLAN_COPY: Record<GiftPlan, { tab: string; text: string }> = {
  pro: {
    tab: 'Pro',
    text: 'Every Pro feature for one person: more profiles, the full contact tools, analytics and card styling.',
  },
  team: {
    tab: 'Team',
    text: 'The Team plan for a whole team. They become its owner and invite the people who fill the seats.',
  },
}

const plans = computed<GiftPlan[]>(() =>
  (['pro', 'team'] as const).filter((plan) => props.offers.some((offer) => offer.plan === plan)),
)
const plan = ref<GiftPlan>('pro')
const offerId = ref<number | null>(null)
const seats = ref(2)
const form = reactive({ recipientName: '', recipientEmail: '', message: '' })
const errors = ref<Record<string, string>>({})

const planOffers = computed(() => props.offers.filter((offer) => offer.plan === plan.value))
const offer = computed(() => planOffers.value.find((item) => item.id === offerId.value) ?? null)
const minSeats = computed(() => offer.value?.minSeats ?? 2)
const maxSeats = computed(() => offer.value?.maxSeats ?? 50)
const isTeam = computed(() => plan.value === 'team')
const total = computed<Money | null>(() => {
  if (!offer.value) return null
  const count = isTeam.value ? seats.value : 1
  return { amount: offer.value.price.amount * count, currency: offer.value.price.currency }
})

function clampSeats() {
  seats.value = Math.min(maxSeats.value, Math.max(minSeats.value, Math.round(seats.value) || 0))
}

function choosePlan(next: GiftPlan) {
  if (plan.value === next) return
  plan.value = next
  offerId.value = planOffers.value[0]?.id ?? null
  clampSeats()
}

function chooseOffer(id: number) {
  offerId.value = id
  clampSeats()
}

// Offers arrive (or change): restore the saved choice once, else start on the first plan/offer.
let restored = false
watch(
  () => props.offers,
  (offers) => {
    if (!offers.length) return
    if (!restored) {
      restored = true
      const saved = loadGiftChoice()
      const match = saved ? offers.find((item) => item.id === saved.offerId) : undefined
      if (saved) {
        form.recipientName = saved.recipientName
        form.recipientEmail = saved.recipientEmail
        form.message = saved.message
      }
      if (saved && match) {
        plan.value = match.plan
        offerId.value = match.id
        if (saved.seats) seats.value = saved.seats
        clampSeats()
        return
      }
    }
    if (!plans.value.includes(plan.value)) plan.value = plans.value[0] ?? 'pro'
    if (!offer.value) offerId.value = planOffers.value[0]?.id ?? null
    clampSeats()
  },
  { immediate: true },
)

function validate(): Record<string, string> {
  const next: Record<string, string> = {}
  const name = form.recipientName.trim()
  if (name.length < 2) next.recipientName = 'Enter their name.'
  else if (name.length > GIFT_LIMITS.recipientName)
    next.recipientName = `Up to ${GIFT_LIMITS.recipientName} characters.`
  if (!EMAIL_PATTERN.test(form.recipientEmail.trim()))
    next.recipientEmail = 'Enter their email address: we send the gift there.'
  if (form.message.length > GIFT_LIMITS.message)
    next.message = `Up to ${GIFT_LIMITS.message} characters.`
  return next
}
watch(form, () => {
  if (Object.keys(errors.value).length) errors.value = validate()
})

function persist() {
  if (!offer.value) return
  saveGiftChoice({
    plan: offer.value.plan,
    offerId: offer.value.id,
    seats: isTeam.value ? seats.value : null,
    recipientName: form.recipientName.trim(),
    recipientEmail: form.recipientEmail.trim(),
    message: form.message.trim(),
  })
}
// Keep the choice while they fill it in (a reload or the back button keeps it too).
watch([offerId, seats, form], () => restored && persist(), { deep: true })

function proceed() {
  errors.value = validate()
  if (Object.keys(errors.value).length || !offer.value) {
    const first = Object.keys(errors.value)[0]
    if (first) document.getElementById(`give-${first}`)?.focus()
    return
  }
  persist()
  void router.push({ name: 'gift-checkout' })
}

/** Team: "per seat". Pro: what it works out at a month (one payment, nothing renews). */
function priceNote(item: GiftOffer): string {
  if (item.perSeat || item.plan === 'team') return 'per seat'
  if (item.months <= 1) return 'one payment'
  const monthly = {
    amount: Math.round(item.price.amount / item.months),
    currency: item.price.currency,
  }
  return `${formatMoney(monthly)} a month`
}
</script>

<template>
  <section id="give" class="mk-section gf-give" aria-labelledby="give-title">
    <header class="mk-heading is-center">
      <p class="eyebrow mk-eyebrow">GIVE KEDAK CONNECT</p>
      <h2 id="give-title" class="mk-title">Give Kedak Connect.</h2>
      <p class="mk-intro">
        Pro for one person, or Team for a whole team. We email your gift today and it starts the day
        they redeem it. Nothing renews.
      </p>
    </header>

    <form
      class="gf-give-panel"
      novalidate
      :aria-busy="props.loading || undefined"
      @submit.prevent="proceed"
    >
      <div v-if="plans.length > 1" class="gf-give-tabs">
        <div class="mk-billing" role="tablist" aria-label="Plan">
          <button
            v-for="item in plans"
            :key="item"
            type="button"
            role="tab"
            class="mk-billing-option"
            :class="{ 'is-active': plan === item }"
            :aria-selected="plan === item"
            @click="choosePlan(item)"
          >
            {{ PLAN_COPY[item].tab }}
          </button>
        </div>
      </div>

      <div class="gf-give-plan">
        <h3 class="gf-give-plan-name">
          <SkeletonText v-if="props.loading" width="12rem" />
          <template v-else>{{ planName(plan) }}</template>
        </h3>
        <p>
          <SkeletonText v-if="props.loading" width="100%" />
          <template v-else>{{ PLAN_COPY[plan].text }}</template>
        </p>
      </div>

      <fieldset class="gf-give-step">
        <legend>How long</legend>
        <div class="gf-lengths" role="radiogroup" aria-label="How long">
          <template v-if="props.loading">
            <span v-for="index in 3" :key="index" class="gf-length" aria-hidden="true">
              <strong class="gf-length-months"><SkeletonText width="5rem" /></strong>
              <span class="gf-length-price"><SkeletonText width="4rem" /></span>
              <small><SkeletonText width="3rem" /></small>
            </span>
          </template>
          <button
            v-for="item in planOffers"
            v-else
            :key="item.id"
            type="button"
            role="radio"
            class="gf-length"
            :class="{ 'is-active': item.id === offerId }"
            :aria-checked="item.id === offerId"
            @click="chooseOffer(item.id)"
          >
            <strong class="gf-length-months">{{ monthsLabel(item.months) }}</strong>
            <span class="gf-length-price price-text">{{ formatMoney(item.price) }}</span>
            <small>{{ priceNote(item) }}</small>
            <i
              v-if="item.id === offerId"
              class="pi pi-check-circle gf-length-check"
              aria-hidden="true"
            ></i>
          </button>
        </div>
      </fieldset>

      <fieldset v-if="isTeam && offer" class="gf-give-step gf-seats">
        <legend>Seats</legend>
        <div class="gf-seats-row">
          <QuantityStepper
            v-model="seats"
            :min="minSeats"
            :max="maxSeats"
            label="Seats"
            noun="seats"
          />
          <p class="gf-seats-sum">
            <span>{{ seatsLabel(seats) }} × {{ formatMoney(offer.price) }}</span>
            <strong class="price-text">{{ formatMoney(total) }}</strong>
          </p>
        </div>
        <small class="shop-field-hint"
          >From {{ minSeats }} to {{ maxSeats }} seats, the owner included.</small
        >
      </fieldset>

      <fieldset class="gf-give-step">
        <legend>Who it’s for</legend>
        <div class="shop-fields-grid">
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="give-recipientName"
                v-model="form.recipientName"
                autocomplete="off"
                :maxlength="GIFT_LIMITS.recipientName"
                :invalid="Boolean(errors.recipientName)"
                :aria-invalid="Boolean(errors.recipientName)"
              />
              <label for="give-recipientName">Their name</label>
            </FloatLabel>
            <small v-if="errors.recipientName" class="ops-field-error">{{
              errors.recipientName
            }}</small>
          </div>
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="give-recipientEmail"
                v-model="form.recipientEmail"
                type="email"
                autocomplete="off"
                :invalid="Boolean(errors.recipientEmail)"
                :aria-invalid="Boolean(errors.recipientEmail)"
                aria-describedby="give-recipientEmail-note"
              />
              <label for="give-recipientEmail">Their email</label>
            </FloatLabel>
            <small v-if="errors.recipientEmail" class="ops-field-error">{{
              errors.recipientEmail
            }}</small>
            <small v-else id="give-recipientEmail-note" class="shop-field-hint"
              >We email the gift here as soon as it’s paid. Never any prices.</small
            >
          </div>
          <div class="people-field shop-field-wide">
            <FloatLabel class="checkout-float-label" variant="in">
              <Textarea
                id="give-message"
                v-model="form.message"
                rows="3"
                auto-resize
                :maxlength="GIFT_LIMITS.message"
                :invalid="Boolean(errors.message)"
                :aria-invalid="Boolean(errors.message)"
                aria-describedby="give-message-count"
              />
              <label for="give-message">Your message (optional)</label>
            </FloatLabel>
            <small v-if="errors.message" class="ops-field-error">{{ errors.message }}</small>
            <small id="give-message-count" class="shop-field-count"
              >{{ form.message.length }} / {{ GIFT_LIMITS.message }}</small
            >
          </div>
        </div>
        <p class="gf-give-from">
          <i class="pi pi-user" aria-hidden="true"></i>
          <span v-if="auth.isSignedIn && auth.account?.name"
            >From <strong>{{ auth.account.name }}</strong></span
          >
          <span v-else>From: the name you give at checkout. No account needed.</span>
        </p>
      </fieldset>

      <div class="gf-give-footer">
        <p class="gf-give-total">
          <span>Total</span>
          <strong class="price-text">
            <SkeletonText v-if="props.loading || !total" width="4rem" />
            <template v-else>{{ formatMoney(total) }}</template>
          </strong>
        </p>
        <Button
          type="submit"
          class="kedak-action gf-give-continue"
          icon="pi pi-arrow-right"
          icon-pos="right"
          label="Continue to payment"
          :disabled="props.loading || !offer"
        />
      </div>
    </form>
  </section>
</template>
