<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import {
  confirmAction,
  formatDateTime,
  formatNumber,
  formatRelative,
} from '../../../../utils/format'
import { formatMoney } from '../../format'
import type { OpsPlan, PlanKey } from '../../types'
import PlanBadge from '../PlanBadge.vue'

/**
 * One plan in the Plans & features catalogue: name (and "Hidden"), tagline, active accounts,
 * monthly and yearly prices (yearly as the per-month equivalent, the amount billed and the
 * saving), who changed it last, and its action: "Edit prices" (paid plans) or the visibility
 * switch (Free; hiding asks first). `loading` keeps the row's frame with placeholders.
 */
const props = withDefaults(
  defineProps<{ planKey: PlanKey; plan?: OpsPlan | null; loading?: boolean; busy?: boolean }>(),
  { plan: null, loading: false, busy: false },
)
const emit = defineEmits<{ edit: []; visibility: [visible: boolean] }>()
const switchId = useId()

const p = computed(() => (props.loading ? null : props.plan))
const free = computed(() => p.value !== null && p.value.monthly.amount === 0)
const unit = computed(() => (p.value?.perMember ? 'per seat / month' : '/ month'))
const seat = computed(() => (p.value?.perMember ? ' per seat' : ''))
const canEdit = computed(() => props.planKey !== 'free')

// PrimeVue's switch keeps its own state: remount it when hiding is called off.
const revision = ref(0)
async function change(visible: boolean) {
  if (
    visible ||
    confirmAction(
      'Hide the Free plan?\n\nNew visitors only see the paid plans on pricing and sign-up. Existing Free accounts keep working as they are.',
    )
  ) {
    emit('visibility', visible)
    return
  }
  revision.value += 1
  await nextTick()
  document.getElementById(switchId)?.focus()
}
</script>

<template>
  <li
    class="ops-plan-row"
    :class="[`is-${props.planKey}`, { 'is-hidden': p && !p.visible, 'is-busy': props.busy }]"
  >
    <div class="ops-plan-id">
      <div class="ops-plan-name">
        <PlanBadge :plan="props.planKey" />
        <span v-if="p && !p.visible" class="ops-badge is-warn"
          ><i class="pi pi-eye-slash" aria-hidden="true"></i>Hidden</span
        >
      </div>
      <p class="ops-plan-tagline">
        <SkeletonText v-if="!p" width="14rem" />
        <template v-else>{{ p.tagline }}</template>
      </p>
      <small class="ops-plan-meta">
        <SkeletonText v-if="!p" width="7rem" />
        <template v-else>{{ formatNumber(p.accountCount) }} active accounts</template>
      </small>
    </div>

    <dl class="ops-plan-pricing">
      <div>
        <dt>Monthly</dt>
        <dd>
          <span class="ops-price">
            <SkeletonText v-if="!p" width="3.5rem" />
            <template v-else-if="free"><strong>€0</strong></template>
            <template v-else
              ><strong>{{ formatMoney(p.monthly) }}</strong> <small>{{ unit }}</small></template
            >
          </span>
          <small class="ops-plan-billed">
            <SkeletonText v-if="!p" width="6rem" />
            <template v-else>{{ free ? 'Free forever' : 'Billed monthly' }}</template>
          </small>
        </dd>
      </div>
      <div>
        <dt>
          Yearly
          <span v-if="p && !free && p.yearlyDiscountPercent" class="ops-plan-save"
            >save {{ p.yearlyDiscountPercent }}%</span
          >
        </dt>
        <dd>
          <span class="ops-price">
            <SkeletonText v-if="!p" width="3.5rem" />
            <template v-else-if="free"><strong>€0</strong></template>
            <template v-else
              ><strong>{{ formatMoney(p.yearlyPerMonth) }}</strong>
              <small>{{ unit }}</small></template
            >
          </span>
          <small class="ops-plan-billed">
            <SkeletonText v-if="!p" width="7rem" />
            <template v-else-if="free">No billing</template>
            <template v-else>{{ formatMoney(p.yearly) }}{{ seat }} billed yearly</template>
          </small>
        </dd>
      </div>
    </dl>

    <div class="ops-plan-side">
      <template v-if="props.planKey === 'free'">
        <label class="ops-plan-visibility" :for="switchId">
          <ToggleSwitch
            :key="revision"
            :model-value="p?.visible ?? true"
            :input-id="switchId"
            :disabled="!p || props.busy || !p.permissions.toggleVisibility"
            @update:model-value="change"
          />
          <span>
            <SkeletonText v-if="!p" width="9rem" />
            <template v-else>{{
              p.visible ? 'Visible on pricing and sign-up' : 'Hidden from pricing and sign-up'
            }}</template>
          </span>
        </label>
      </template>
      <template v-else>
        <span class="ops-plan-visibility is-static">
          <i class="pi pi-eye" aria-hidden="true"></i>
          <span>Visible on pricing and sign-up</span>
        </span>
        <ActionButton
          v-if="canEdit"
          kind="edit"
          label="Edit prices"
          compact
          :disabled="!p || !p.permissions.editPrice || props.busy"
          :aria-label="`Edit ${p?.name ?? 'plan'} prices`"
          @click="emit('edit')"
        />
      </template>
      <small class="ops-plan-changed">
        <template v-if="p?.updatedBy && p.updatedAt">
          Changed by {{ p.updatedBy.name }},
          <time :datetime="p.updatedAt" :title="formatDateTime(p.updatedAt)">{{
            formatRelative(p.updatedAt)
          }}</time>
        </template>
        <template v-else-if="p">Catalogue default</template>
      </small>
    </div>
  </li>
</template>
