<script setup lang="ts">
import { computed } from 'vue'
import SkeletonRows from '../../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDateTime, formatRelative } from '../../../../utils/format'
import { statusMeta } from '../statuses'
import { auditActionLabel } from '../../format'
import type { AuditEntry, OpsCardDetail } from '../../types'

/**
 * A card's status history: its audit entries (newest first) ending with when it was added to
 * stock. Status changes read "Active → Lost"; owner changes show the emails.
 */
const props = withDefaults(defineProps<{ card?: OpsCardDetail | null; loading?: boolean }>(), {
  card: null,
  loading: false,
})

function describe(entry: AuditEntry): string {
  const parts: string[] = []
  const status = entry.changes?.status
  if (status) {
    const from = status.from ? statusMeta('card', String(status.from)).label : '—'
    const to = status.to ? statusMeta('card', String(status.to)).label : 'removed'
    parts.push(`${from} → ${to}`)
  }
  const owner = entry.changes?.owner
  if (owner) parts.push(`Owner ${owner.from ?? 'none'} → ${owner.to ?? 'none'}`)
  return parts.join(' · ')
}

const items = computed(() => {
  const card = props.card
  if (!card) return []
  const rows = card.history.map((entry) => ({
    id: entry.id,
    title: auditActionLabel(entry.action),
    detail: describe(entry),
    who: entry.actor.name,
    note: entry.note,
    at: entry.at,
  }))
  const added = card.history.some((entry) => entry.action === 'card.batch_add')
  if (!added) {
    rows.push({
      id: 'created',
      title: 'Added to stock',
      detail: `Batch ${card.batch}`,
      who: 'Production',
      note: null,
      at: card.createdAt,
    })
  }
  return rows
})
</script>

<template>
  <ol class="ops-card-history">
    <SkeletonRows v-if="props.loading" :rows="3" label="Loading history">
      <li>
        <span class="ops-card-history-dot" aria-hidden="true"></span>
        <div>
          <strong><SkeletonText width="9rem" /></strong>
          <small><SkeletonText width="12rem" /></small>
        </div>
      </li>
    </SkeletonRows>
    <li v-for="item in items" v-else :key="item.id">
      <span class="ops-card-history-dot" aria-hidden="true"></span>
      <div>
        <strong>{{ item.title }}</strong>
        <small v-if="item.detail">{{ item.detail }}</small>
        <small
          >{{ item.who }} ·
          <time :datetime="item.at" :title="formatDateTime(item.at)">{{
            formatRelative(item.at)
          }}</time></small
        >
        <small v-if="item.note" class="ops-card-history-note">“{{ item.note }}”</small>
      </div>
    </li>
  </ol>
</template>
