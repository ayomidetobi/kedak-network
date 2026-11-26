<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useAuthStore } from '../../../stores/auth'
import { formatDateTime, formatRelative } from '../../../utils/format'
import { canOpen } from '../access'
import { auditActionLabel, auditTargetRoute } from '../format'
import type { AuditEntry } from '../types'

/**
 * One audit entry as an `li` in a `ul.ops-rows`: what happened to which record, who did it and
 * when. Links to the record's ops page when the viewer's role can open it. `loading` renders the
 * same row with placeholders. `openable` (Audit log): the row is a button that emits `open`
 * (the page shows the entry's details, with the target link there) instead of a link.
 */
const props = withDefaults(
  defineProps<{ entry?: AuditEntry | null; loading?: boolean; openable?: boolean }>(),
  { entry: null, loading: false, openable: false },
)
const emit = defineEmits<{ open: [entry: AuditEntry] }>()

const router = useRouter()
const auth = useAuthStore()
const to = computed(() => {
  if (!props.entry || props.openable) return null
  const target = auditTargetRoute(props.entry.target)
  if (!target) return null
  const resolved = router.resolve(target)
  return canOpen(auth.role, resolved.meta.staffRoles) ? target : null
})
</script>

<template>
  <li class="ops-audit-row">
    <button
      v-if="props.openable && props.entry && !props.loading"
      type="button"
      class="ops-row ops-audit-open"
      @click="emit('open', props.entry)"
    >
      <span class="ops-row-main">
        <strong>
          {{ auditActionLabel(props.entry.action) }}
          <span class="ops-audit-target">{{ props.entry.target.label }}</span>
        </strong>
        <small>
          {{ props.entry.actor.name
          }}<template v-if="props.entry.note"> · “{{ props.entry.note }}”</template>
        </small>
      </span>
      <span class="ops-row-meta ops-audit-when">
        <small>
          <time :datetime="props.entry.at" :title="formatDateTime(props.entry.at)">{{
            formatRelative(props.entry.at)
          }}</time>
        </small>
      </span>
    </button>
    <component :is="to ? RouterLink : 'div'" v-else :to="to ?? undefined" class="ops-row">
      <span class="ops-row-main">
        <strong>
          <SkeletonText v-if="props.loading || !props.entry" width="14rem" />
          <template v-else>
            {{ auditActionLabel(props.entry.action) }}
            <span class="ops-audit-target">{{ props.entry.target.label }}</span>
          </template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.entry" width="9rem" />
          <template v-else>
            {{ props.entry.actor.name
            }}<template v-if="props.entry.note"> · “{{ props.entry.note }}”</template>
          </template>
        </small>
      </span>
      <span class="ops-row-meta ops-audit-when">
        <small>
          <SkeletonText v-if="props.loading || !props.entry" width="4rem" />
          <time v-else :datetime="props.entry.at" :title="formatDateTime(props.entry.at)">{{
            formatRelative(props.entry.at)
          }}</time>
        </small>
      </span>
    </component>
  </li>
</template>
