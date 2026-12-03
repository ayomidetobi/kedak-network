<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import ActionButton from '../../../components/ActionButton.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { giftPlanLabel } from '../../../marketing/gift/gift'
import { personalisationSummary, type ShopCartLine } from '../cart'
import { formatMoney } from '../utils'
import type { CartIssue, Money } from '../types'
import QuantityStepper from './QuantityStepper.vue'

/**
 * One cart line: photo, name, personalisation, quantity stepper, remove and the line total.
 * `lineTotal` comes from POST /cart/validate (until then the price snapshot is shown).
 * `issues` are the server's messages for this line. `readonly` for the checkout summary.
 */
const props = withDefaults(
  defineProps<{
    line: ShopCartLine
    lineTotal?: Money | null
    issues?: CartIssue[]
    pricing?: boolean
    readonly?: boolean
  }>(),
  { lineTotal: null, issues: () => [], pricing: false, readonly: false },
)
const emit = defineEmits<{ quantity: [value: number]; remove: [] }>()

const quantity = computed({
  get: () => props.line.quantity,
  set: (value: number) => emit('quantity', value),
})
/** A stray gift subscription (phase 4): no product page, no quantity. */
const gift = computed(() => props.line.giftSubscription ?? null)
const summary = computed(() =>
  gift.value
    ? `Gift subscription · ${giftPlanLabel(gift.value.plan, gift.value.months, gift.value.seats)}`
    : personalisationSummary(props.line),
)
const total = computed<Money>(
  () =>
    props.lineTotal ?? {
      amount: props.line.unitPrice.amount * props.line.quantity,
      currency: props.line.unitPrice.currency,
    },
)
</script>

<template>
  <li
    class="shop-line"
    :class="{ 'has-issue': props.issues.length, 'is-readonly': props.readonly }"
  >
    <span v-if="gift" class="shop-line-thumb is-empty" aria-hidden="true"
      ><i class="pi pi-gift"></i
    ></span>
    <RouterLink
      v-else
      :to="{ name: 'shop-product', params: { slug: props.line.slug } }"
      class="shop-line-thumb"
      :class="{ 'is-empty': !props.line.imageUrl }"
      tabindex="-1"
      aria-hidden="true"
    >
      <img v-if="props.line.imageUrl" :src="props.line.imageUrl" alt="" />
      <i v-else class="pi pi-image"></i>
    </RouterLink>
    <div class="shop-line-copy">
      <RouterLink v-if="gift" :to="{ name: 'gift', hash: '#give' }" class="shop-line-name">{{
        props.line.name
      }}</RouterLink>
      <RouterLink
        v-else
        :to="{ name: 'shop-product', params: { slug: props.line.slug } }"
        class="shop-line-name"
        >{{ props.line.name }}</RouterLink
      >
      <small v-if="summary">{{ summary }}</small>
      <small v-if="props.readonly">Quantity {{ props.line.quantity }}</small>
      <p v-for="issue in props.issues" :key="issue.code" class="upload-error shop-line-issue">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ issue.message }}</span>
      </p>
    </div>
    <div v-if="!props.readonly" class="shop-line-controls">
      <QuantityStepper v-if="!gift" v-model="quantity" :label="`Quantity of ${props.line.name}`" />
      <ActionButton
        kind="delete"
        label="Remove"
        compact
        class="person-danger-soft"
        :aria-label="`Remove ${props.line.name}`"
        @click="emit('remove')"
      />
    </div>
    <strong class="shop-line-total price-text">
      <SkeletonText v-if="props.pricing" width="3.5rem" />
      <template v-else>{{ formatMoney(total) }}</template>
    </strong>
  </li>
</template>
