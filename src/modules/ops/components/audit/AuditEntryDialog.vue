<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Dialog from 'primevue/dialog'
import TextLink from '../../../../components/TextLink.vue'
import { useAuthStore } from '../../../../stores/auth'
import { formatDateTime, formatRelative } from '../../../../utils/format'
import { canOpen } from '../../access'
import { auditActionLabel, auditTargetRoute, formatMoney } from '../../format'
import type { AuditEntry, Money } from '../../types'

/**
 * One audit entry in full (Audit log): what changed (each field before → after), the note, who
 * acted and when, and links to the record and to every entry about it.
 */
const props = defineProps<{ entry: AuditEntry | null }>()
const visible = defineModel<boolean>('visible', { default: false })

const router = useRouter()
const auth = useAuthStore()

const TARGET_TYPES: Record<string, string> = {
  account: 'Account',
  card: 'NFC card',
  team: 'Team',
  subscription: 'Subscription',
  plan: 'Plan',
  feature: 'Feature',
}
const ROLE_LABELS: Record<string, string> = {
  production: 'Production',
  ops: 'Ops',
  admin: 'Admin',
  system: 'Automatic',
}

const targetLink = computed(() => {
  if (!props.entry) return null
  const to = auditTargetRoute(props.entry.target)
  if (!to) return null
  return canOpen(auth.role, router.resolve(to).meta.staffRoles) ? to : null
})
const changes = computed(() => Object.entries(props.entry?.changes ?? {}))

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (value === true) return 'Yes'
  if (value === false) return 'No'
  if (typeof value === 'string') {
    return /^\d{4}-\d{2}-\d{2}T/.test(value) ? formatDateTime(value) : value
  }
  if (typeof value === 'number') return String(value)
  if (isMoney(value)) return formatMoney(value)
  return JSON.stringify(value)
}
function isMoney(value: unknown): value is Money {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Money).amount === 'number' &&
    typeof (value as Money).currency === 'string'
  )
}
function fieldLabel(field: string): string {
  const text = field.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_.]/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="props.entry ? auditActionLabel(props.entry.action) : 'Audit entry'"
    class="profiles-dialog ops-audit-dialog"
    :style="{ width: 'min(560px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <template v-if="props.entry">
      <dl class="ops-facts ops-audit-facts">
        <div>
          <dt>When</dt>
          <dd>
            <time :datetime="props.entry.at">{{ formatDateTime(props.entry.at) }}</time>
            <small> · {{ formatRelative(props.entry.at) }}</small>
          </dd>
        </div>
        <div>
          <dt>Who</dt>
          <dd>
            {{ props.entry.actor.name }}
            <small v-if="props.entry.actor.email"> · {{ props.entry.actor.email }}</small>
            <span class="ops-badge is-neutral ops-audit-role">{{
              ROLE_LABELS[props.entry.actor.role] ?? props.entry.actor.role
            }}</span>
          </dd>
        </div>
        <div>
          <dt>{{ TARGET_TYPES[props.entry.target.type] ?? 'Record' }}</dt>
          <dd>
            {{ props.entry.target.label }}
            <small
              ><code>{{ props.entry.target.id }}</code></small
            >
          </dd>
        </div>
        <div>
          <dt>Action</dt>
          <dd>
            <code>{{ props.entry.action }}</code>
          </dd>
        </div>
      </dl>

      <h3 class="ops-audit-subhead">Changes</h3>
      <div v-if="changes.length" class="ops-audit-changes" role="table" aria-label="Changes">
        <div class="ops-audit-change is-head" role="row">
          <span role="columnheader">Field</span>
          <span role="columnheader">Before</span>
          <span aria-hidden="true"></span>
          <span role="columnheader">After</span>
        </div>
        <div v-for="[field, change] in changes" :key="field" class="ops-audit-change" role="row">
          <span role="cell" class="ops-audit-field">{{ fieldLabel(field) }}</span>
          <span role="cell" class="ops-audit-before">{{ show(change.from) }}</span>
          <i class="pi pi-arrow-right" aria-hidden="true"></i>
          <span role="cell" class="ops-audit-after">{{ show(change.to) }}</span>
        </div>
      </div>
      <p v-else class="settings-note">No field changes recorded for this action.</p>

      <h3 class="ops-audit-subhead">Note</h3>
      <p class="ops-audit-note">{{ props.entry.note || 'No note.' }}</p>

      <div class="ops-audit-links">
        <TextLink v-if="targetLink" :to="targetLink">Open {{ props.entry.target.label }}</TextLink>
        <TextLink
          :to="{
            name: 'ops-audit',
            query: { target: props.entry.target.id, targetLabel: props.entry.target.label },
          }"
          @click="visible = false"
          >Every entry about this record</TextLink
        >
      </div>
    </template>
  </Dialog>
</template>
