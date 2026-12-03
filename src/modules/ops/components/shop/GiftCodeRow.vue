<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate } from '../../../../utils/format'
import StatusBadge from '../StatusBadge.vue'
import type { StaffGiftCode } from '../../services/gifting'

/**
 * One Pro gift code in the ops list: code and its order, product and months, status, dates (and
 * who redeemed it). Admins get Void on issued codes. `loading` = the same row with placeholders.
 */
const props = withDefaults(
  defineProps<{
    code?: StaffGiftCode | null
    canEdit?: boolean
    voiding?: boolean
    loading?: boolean
  }>(),
  { code: null, canEdit: false, voiding: false, loading: false },
)
const emit = defineEmits<{ void: [code: StaffGiftCode] }>()
</script>

<template>
  <li class="ops-gift-code-row">
    <div class="ops-row">
      <span class="ops-row-main">
        <strong class="ops-coupon-code">
          <SkeletonText v-if="!props.code" width="8rem" />
          <template v-else>{{ props.code.code }}</template>
        </strong>
        <small>
          <SkeletonText v-if="!props.code" width="5rem" />
          <template v-else
            >Order
            <RouterLink :to="{ name: 'ops-shop-order', params: { id: props.code.orderId } }">{{
              props.code.orderId
            }}</RouterLink></template
          >
        </small>
      </span>
      <span class="ops-row-meta ops-gift-code-product">
        <strong>
          <SkeletonText v-if="!props.code" width="8rem" />
          <template v-else>{{ props.code.productName }}</template>
        </strong>
        <small>
          <SkeletonText v-if="!props.code" width="4rem" />
          <template v-else
            >{{ props.code.proMonths }} month{{ props.code.proMonths === 1 ? '' : 's' }} of
            {{ props.code.plan === 'team' ? 'Team' : 'Pro'
            }}<template v-if="props.code.plan === 'team' && props.code.seats">
              · {{ props.code.seats }} seats</template
            ></template
          >
        </small>
      </span>
      <span class="ops-gift-code-status">
        <StatusBadge kind="gift" :status="props.code?.status" :loading="!props.code" />
      </span>
      <span class="ops-row-meta ops-gift-code-dates">
        <small>
          <SkeletonText v-if="!props.code" width="7rem" />
          <template v-else
            >Issued {{ formatDate(props.code.issuedAt) }} · expires
            {{ formatDate(props.code.expiresAt) }}</template
          >
        </small>
        <small v-if="props.code?.redeemedAt">
          Redeemed {{ formatDate(props.code.redeemedAt) }}
          <template v-if="props.code.redeemedByEmail">
            by {{ props.code.redeemedByEmail }}</template
          >
        </small>
      </span>
      <span class="ops-gift-code-action">
        <ActionButton
          v-if="props.code && props.canEdit && props.code.status === 'issued'"
          kind="delete"
          icon="pi pi-ban"
          label="Void"
          compact
          class="person-danger-soft"
          :loading="props.voiding"
          :aria-label="`Void ${props.code.code}`"
          @click="emit('void', props.code)"
        />
      </span>
    </div>
  </li>
</template>
