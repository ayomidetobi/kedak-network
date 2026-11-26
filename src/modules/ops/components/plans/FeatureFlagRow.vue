<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { confirmAction, formatDateTime, formatRelative } from '../../../../utils/format'
import type { OpsFeatureFlag } from '../../types'
import PlanBadge from '../PlanBadge.vue'

/**
 * One feature's global switch (Plans & features): label, key and plans, the effective state
 * and where it comes from (default from the catalogue or env, or a DB override), who changed it
 * last, how many per-account overrides it has, the switch and "Reset to default".
 * Turning a feature off asks first (it affects every account); `toggle` is emitted only once
 * confirmed. `busy` disables the row's controls while a change is saving.
 */
const props = withDefaults(
  defineProps<{ flag?: OpsFeatureFlag | null; loading?: boolean; busy?: boolean }>(),
  { flag: null, loading: false, busy: false },
)
const emit = defineEmits<{ toggle: [enabled: boolean]; reset: [] }>()
const switchId = useId()

// PrimeVue's switch keeps its own state: remount it when a change is called off so it shows the
// real value again, and give focus back.
const revision = ref(0)
async function change(enabled: boolean) {
  const flag = f.value
  if (!flag) return
  const ok =
    enabled ||
    confirmAction(
      `Turn off “${flag.label}” for everyone?\n\nEvery account loses ${flag.label}, whatever its plan or overrides, until it is turned back on.`,
    )
  if (ok) {
    emit('toggle', enabled)
    return
  }
  revision.value += 1
  await nextTick()
  document.getElementById(switchId)?.focus()
}

const f = computed(() => (props.loading ? null : props.flag))
const source = computed(() => {
  const flag = f.value
  if (!flag) return ''
  const fromWhere = flag.defaultSource === 'env' ? 'server env' : 'catalogue'
  const def = `default ${flag.defaultEnabled ? 'on' : 'off'} (${fromWhere})`
  return flag.override === null ? def.charAt(0).toUpperCase() + def.slice(1) : `Override · ${def}`
})
const overrides = computed(() => {
  const flag = f.value
  if (!flag || (!flag.grants && !flag.revokes)) return ''
  const parts = []
  if (flag.grants) parts.push(`${flag.grants} grant${flag.grants === 1 ? '' : 's'}`)
  if (flag.revokes) parts.push(`${flag.revokes} revoke${flag.revokes === 1 ? '' : 's'}`)
  return parts.join(' · ')
})
</script>

<template>
  <li class="ops-flag-row" :class="{ 'is-off': f && !f.enabled, 'is-busy': props.busy }">
    <div class="ops-flag-main">
      <label :for="switchId">
        <strong>
          <SkeletonText v-if="!f" width="10rem" />
          <template v-else>{{ f.label }}</template>
        </strong>
        <small>
          <SkeletonText v-if="!f" width="14rem" />
          <template v-else
            ><code>{{ f.key }}</code> · {{ f.description }}</template
          >
        </small>
      </label>
      <span class="ops-flag-plans">
        <template v-if="!f"><PlanBadge loading /></template>
        <template v-else>
          <PlanBadge v-for="plan in f.plans" :key="plan" :plan="plan" />
        </template>
      </span>
    </div>

    <div class="ops-flag-state">
      <span v-if="!f" class="ops-badge is-neutral" aria-hidden="true">
        <SkeletonText width="2.5rem" />
      </span>
      <span v-else class="ops-badge" :class="f.enabled ? 'is-ok' : 'is-danger'">
        <i :class="f.enabled ? 'pi pi-check-circle' : 'pi pi-ban'" aria-hidden="true"></i
        >{{ f.enabled ? 'On' : 'Off' }}
      </span>
      <small>
        <SkeletonText v-if="!f" width="9rem" />
        <template v-else>{{ source }}</template>
      </small>
      <small v-if="f?.updatedBy && f.updatedAt" class="ops-flag-changed">
        {{ f.updatedBy.name }} ·
        <time :datetime="f.updatedAt" :title="formatDateTime(f.updatedAt)">{{
          formatRelative(f.updatedAt)
        }}</time>
      </small>
      <small v-if="overrides" class="ops-flag-overrides">
        <i class="pi pi-user-edit" aria-hidden="true"></i>{{ overrides }}
      </small>
    </div>

    <div class="ops-flag-controls">
      <ToggleSwitch
        :key="revision"
        :model-value="f?.enabled ?? false"
        :input-id="switchId"
        :disabled="!f || props.busy"
        :aria-label="f ? `${f.label}: on for everyone` : 'Loading'"
        @update:model-value="change"
      />
      <ActionButton
        v-if="f && f.override !== null"
        kind="cancel"
        icon="pi pi-undo"
        label="Reset to default"
        compact
        :disabled="props.busy"
        @click="emit('reset')"
      />
    </div>
  </li>
</template>
