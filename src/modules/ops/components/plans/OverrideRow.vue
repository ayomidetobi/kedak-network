<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate, formatDateTime } from '../../../../utils/format'
import type { OpsEntitlementOverride } from '../../types'

/**
 * One per-account override in the Plans & features overview: account (links to its page, where
 * overrides are added and edited), feature, grant or revoke, note, expiry, who set it, Remove.
 */
const props = withDefaults(
  defineProps<{ override?: OpsEntitlementOverride | null; loading?: boolean; busy?: boolean }>(),
  { override: null, loading: false, busy: false },
)
const emit = defineEmits<{ remove: [override: OpsEntitlementOverride] }>()
const o = computed(() => (props.loading ? null : props.override))
</script>

<template>
  <li class="ops-override-row">
    <div class="ops-override-account">
      <strong>
        <SkeletonText v-if="!o" width="8rem" />
        <RouterLink v-else :to="{ name: 'ops-account', params: { id: o.account.id } }">{{
          o.account.name
        }}</RouterLink>
      </strong>
      <small>
        <SkeletonText v-if="!o" width="11rem" />
        <template v-else>{{ o.account.email }}</template>
      </small>
    </div>

    <div class="ops-override-feature">
      <strong>
        <SkeletonText v-if="!o" width="9rem" />
        <template v-else>{{ o.featureLabel }}</template>
      </strong>
      <small>
        <SkeletonText v-if="!o" width="7rem" />
        <code v-else>{{ o.feature }}</code>
      </small>
    </div>

    <div class="ops-override-mode">
      <span v-if="!o" class="ops-badge is-neutral" aria-hidden="true">
        <SkeletonText width="3.5rem" />
      </span>
      <span v-else class="ops-badge" :class="o.mode === 'grant' ? 'is-ok' : 'is-danger'">
        <i
          :class="o.mode === 'grant' ? 'pi pi-plus-circle' : 'pi pi-minus-circle'"
          aria-hidden="true"
        ></i
        >{{ o.mode === 'grant' ? 'Granted' : 'Revoked' }}
      </span>
      <small>
        <SkeletonText v-if="!o" width="5rem" />
        <template v-else>{{
          o.expiresAt ? `Until ${formatDate(o.expiresAt)}` : 'No expiry'
        }}</template>
      </small>
    </div>

    <div class="ops-override-note">
      <span>
        <SkeletonText v-if="!o" width="10rem" />
        <template v-else>{{ o.note || '—' }}</template>
      </span>
      <small>
        <SkeletonText v-if="!o" width="8rem" />
        <template v-else
          >{{ o.createdBy ?? 'Kedak support' }} ·
          <time :datetime="o.createdAt" :title="formatDateTime(o.createdAt)">{{
            formatDate(o.createdAt)
          }}</time></template
        >
      </small>
    </div>

    <div v-if="o?.permissions?.remove" class="ops-override-actions">
      <ActionButton
        kind="delete"
        label="Remove"
        class="person-danger-soft"
        compact
        :loading="props.busy"
        @click="emit('remove', o)"
      />
    </div>
  </li>
</template>
