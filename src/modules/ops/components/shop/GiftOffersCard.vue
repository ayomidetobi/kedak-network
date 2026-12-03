<script setup lang="ts">
import { computed, ref } from 'vue'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../../components/ActionButton.vue'
import EmptyState from '../../../../components/EmptyState.vue'
import SkeletonRows from '../../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { errorMessage, ServiceError } from '../../../../services/errors'
import { confirmAction } from '../../../../utils/format'
import { formatMoney } from '../../format'
import {
  useCreateGiftOffer,
  useDeleteGiftOffer,
  useGiftOffers,
  useUpdateGiftOffer,
} from '../../queries/gifting'
import {
  GIFT_OFFER_ERROR_COPY,
  type GiftOfferInput,
  type StaffGiftOffer,
} from '../../services/gifting'
import GiftOfferForm from './GiftOfferForm.vue'

/**
 * Gift subscriptions (Ops → Shop → Gifting): the Pro and Team gift offers sold on the Gift page.
 * Table of offers (plan, months, price, per seat, seat range, active, orders); admins add and edit
 * inline, activate (needs a price) or deactivate, and delete offers that were never ordered. Ops
 * staff read (`canEdit` false).
 */
const toast = useToast()
const query = useGiftOffers()
const data = computed(() => query.data.value ?? null)
const canEdit = computed(() => data.value?.canEdit === true)
const currency = computed(() => data.value?.currency ?? data.value?.data[0]?.price.currency ?? '')
const offers = computed(() =>
  [...(data.value?.data ?? [])].sort(
    (a, b) =>
      a.plan.localeCompare(b.plan) || a.displayOrder - b.displayOrder || a.months - b.months,
  ),
)

const create = useCreateGiftOffer()
const update = useUpdateGiftOffer()
const remove = useDeleteGiftOffer()
/** 'new', an offer id being edited, or null. */
const editing = ref<'new' | number | null>(null)
const formError = ref<unknown>(null)
const rowError = ref('')

const planLabel = (offer: StaffGiftOffer) => (offer.plan === 'team' ? 'Team' : 'Pro')
const monthsText = (months: number) => `${months} month${months === 1 ? '' : 's'}`
const label = (offer: StaffGiftOffer) => `${planLabel(offer)} · ${monthsText(offer.months)}`

function startNew() {
  formError.value = null
  rowError.value = ''
  editing.value = 'new'
}
function startEdit(offer: StaffGiftOffer) {
  formError.value = null
  rowError.value = ''
  editing.value = offer.id
}
function stopEditing() {
  editing.value = null
  formError.value = null
}

async function save(input: GiftOfferInput) {
  formError.value = null
  try {
    if (editing.value === 'new') {
      await create.mutateAsync(input)
      toast.add({ severity: 'success', summary: 'Offer added', life: 2400 })
    } else if (typeof editing.value === 'number') {
      await update.mutateAsync({ id: editing.value, patch: input })
      toast.add({ severity: 'success', summary: 'Offer saved', life: 2400 })
    }
    editing.value = null
  } catch (error) {
    formError.value = error
  }
}

async function setActive(offer: StaffGiftOffer, isActive: boolean) {
  rowError.value = ''
  if (
    !isActive &&
    !confirmAction(
      `Stop selling ${label(offer)}?\n\nIt disappears from the Gift page. Codes already sold still work.`,
    )
  )
    return
  try {
    await update.mutateAsync({ id: offer.id, patch: { isActive } })
    toast.add({
      severity: 'success',
      summary: `${label(offer)} ${isActive ? 'is on sale' : 'deactivated'}`,
      life: 2400,
    })
  } catch (error) {
    rowError.value = errorMessage(error, `${label(offer)} couldn’t be changed.`)
  }
}

async function onDelete(offer: StaffGiftOffer) {
  rowError.value = ''
  if (
    !confirmAction(
      `Delete the ${label(offer)} offer?\n\nIt was never ordered. This can’t be undone.`,
    )
  )
    return
  try {
    await remove.mutateAsync(offer.id)
    toast.add({ severity: 'success', summary: `${label(offer)} deleted`, life: 2400 })
  } catch (error) {
    const code = error instanceof ServiceError ? error.code : ''
    rowError.value =
      GIFT_OFFER_ERROR_COPY[code] ?? errorMessage(error, `${label(offer)} couldn’t be deleted.`)
  }
}

const busyId = computed(() =>
  update.isPending.value
    ? (update.variables.value?.id ?? null)
    : remove.isPending.value
      ? (remove.variables.value ?? null)
      : null,
)
</script>

<template>
  <section class="info-card ops-panel ops-gift-offers" aria-labelledby="ops-gift-offers-title">
    <div class="ops-panel-head">
      <h2 id="ops-gift-offers-title">Gift subscriptions</h2>
      <ActionButton
        v-if="canEdit && editing !== 'new'"
        kind="edit"
        icon="pi pi-plus"
        label="Add offer"
        compact
        @click="startNew"
      />
    </div>
    <p class="settings-note">
      <i class="pi pi-gift" aria-hidden="true"></i>
      <span
        >Kedak Connect Pro and Team sold as gifts on the Gift page, emailed to the recipient once
        paid. Team prices are per seat. Prices are in the store currency{{
          currency ? ` (${currency})` : ''
        }}.</span
      >
    </p>
    <p v-if="data && !canEdit" class="settings-note">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>You can view the offers. Only an administrator can change them.</span>
    </p>

    <p v-if="query.isError.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      ><span>{{ errorMessage(query.error.value, 'The offers couldn’t load.') }}</span>
    </p>

    <GiftOfferForm
      v-if="editing === 'new'"
      :currency="currency"
      :saving="create.isPending.value"
      :error="formError"
      @save="save"
      @cancel="stopEditing"
    />

    <p v-if="rowError" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ rowError }}</span>
    </p>

    <div v-if="!query.isError.value" class="ops-gift-offer-head" aria-hidden="true">
      <span>Offer</span><span>Price</span><span>Seats</span><span>Status</span><span>Orders</span
      ><span></span>
    </div>
    <ul v-if="!query.isError.value" class="ops-rows">
      <SkeletonRows v-if="query.isPending.value" :rows="4" label="Loading offers">
        <li class="ops-gift-offer-row" aria-hidden="true">
          <div class="ops-row">
            <span class="ops-row-main"
              ><strong><SkeletonText width="7rem" /></strong
              ><small><SkeletonText width="4rem" /></small
            ></span>
            <span class="ops-row-meta"
              ><strong><SkeletonText width="4rem" /></strong
            ></span>
            <span class="ops-row-meta"
              ><small><SkeletonText width="3rem" /></small
            ></span>
            <span
              ><span class="settings-badge"><SkeletonText width="3rem" /></span
            ></span>
            <span class="ops-row-meta"
              ><small><SkeletonText width="1.5rem" /></small
            ></span>
            <span></span>
          </div>
        </li>
      </SkeletonRows>
      <template v-for="offer in offers" v-else :key="offer.id">
        <li v-if="editing === offer.id" class="ops-gift-offer-editing">
          <GiftOfferForm
            :offer="offer"
            :currency="currency"
            :saving="update.isPending.value"
            :error="formError"
            @save="save"
            @cancel="stopEditing"
          />
        </li>
        <li v-else class="ops-gift-offer-row">
          <div class="ops-row">
            <span class="ops-row-main">
              <strong>{{ label(offer) }}</strong>
              <small>Display order {{ offer.displayOrder }}</small>
            </span>
            <span class="ops-row-meta ops-gift-offer-price">
              <strong class="price-text">{{
                offer.priceAmount ? formatMoney(offer.price) : 'No price'
              }}</strong>
              <small v-if="offer.perSeat || offer.plan === 'team'">per seat</small>
            </span>
            <span class="ops-row-meta ops-gift-offer-seats">
              <small>{{
                offer.plan === 'team'
                  ? `${offer.minSeats ?? '–'} to ${offer.maxSeats ?? '–'}`
                  : '1 person'
              }}</small>
            </span>
            <span class="ops-gift-offer-status">
              <span class="settings-badge" :class="offer.isActive ? 'is-ok' : 'is-warn'">{{
                offer.isActive ? 'On sale' : 'Inactive'
              }}</span>
            </span>
            <span class="ops-row-meta ops-gift-offer-orders">
              <small
                >{{ offer.orderCount }}
                <span class="ops-gift-offer-orders-label"
                  >order{{ offer.orderCount === 1 ? '' : 's' }}</span
                ></small
              >
            </span>
            <span v-if="canEdit" class="ops-gift-offer-actions">
              <ActionButton
                v-if="offer.isActive"
                kind="cancel"
                icon="pi pi-eye-slash"
                label="Deactivate"
                compact
                :loading="busyId === offer.id && update.isPending.value"
                :aria-label="`Deactivate ${label(offer)}`"
                @click="setActive(offer, false)"
              />
              <ActionButton
                v-else
                kind="save"
                type="button"
                icon="pi pi-eye"
                label="Activate"
                compact
                :disabled="!offer.priceAmount"
                :title="offer.priceAmount ? undefined : 'Set a price first'"
                :loading="busyId === offer.id && update.isPending.value"
                :aria-label="`Activate ${label(offer)}`"
                @click="setActive(offer, true)"
              />
              <ActionButton
                kind="edit"
                compact
                :aria-label="`Edit ${label(offer)}`"
                @click="startEdit(offer)"
              />
              <ActionButton
                v-if="offer.canDelete"
                kind="delete"
                compact
                class="person-danger-soft"
                :loading="busyId === offer.id && remove.isPending.value"
                :aria-label="`Delete ${label(offer)}`"
                @click="onDelete(offer)"
              />
            </span>
            <span v-else></span>
          </div>
        </li>
      </template>
    </ul>
    <EmptyState
      v-if="data && !offers.length && editing !== 'new'"
      icon="pi pi-gift"
      title="No gift offers yet"
      :text="
        canEdit
          ? 'Add a Pro or Team offer, set its price and activate it to sell it on the Gift page.'
          : 'An administrator adds them.'
      "
    />
  </section>
</template>
