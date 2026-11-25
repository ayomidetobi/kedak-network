<script setup lang="ts">
import { computed } from 'vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { formatNumber } from '../../../utils/format'

export interface ShareRow {
  key: string
  label: string
  icon?: string
  meta?: string
  count: number
}

/**
 * Ranked table with a share bar per row (top links, traffic sources). Column headers are
 * static; rows show placeholders while loading.
 */
const props = withDefaults(
  defineProps<{
    rows?: ShareRow[]
    caption: string
    labelHeading: string
    countHeading: string
    loading?: boolean
    emptyText?: string
    limit?: number
  }>(),
  { rows: () => [], loading: false, emptyText: 'Nothing yet.', limit: 8 },
)
const total = computed(() => props.rows.reduce((sum, row) => sum + row.count, 0))
const shown = computed(() =>
  total.value ? props.rows.filter((row) => row.count > 0).slice(0, props.limit) : [],
)
function share(count: number) {
  return total.value ? Math.round((count / total.value) * 100) : 0
}
</script>

<template>
  <div class="conn-table-scroll">
    <table class="conn-table conn-share-table">
      <caption class="visually-hidden">
        {{
          props.caption
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ props.labelHeading }}</th>
          <th scope="col" class="conn-num">{{ props.countHeading }}</th>
          <th scope="col" class="conn-share-col">Share</th>
        </tr>
      </thead>
      <tbody>
        <template v-if="props.loading">
          <tr v-for="index in 4" :key="index">
            <td><SkeletonText width="8rem" /></td>
            <td class="conn-num"><SkeletonText width="2.5rem" /></td>
            <td class="conn-share-col"><SkeletonText width="100%" /></td>
          </tr>
        </template>
        <template v-else>
          <tr v-for="row in shown" :key="row.key">
            <td>
              <span class="conn-share-label">
                <i v-if="row.icon" :class="row.icon" aria-hidden="true"></i>
                <span>
                  {{ row.label }}
                  <small v-if="row.meta">{{ row.meta }}</small>
                </span>
              </span>
            </td>
            <td class="conn-num">{{ formatNumber(row.count) }}</td>
            <td class="conn-share-col">
              <span class="conn-share-bar" aria-hidden="true"
                ><span :style="{ width: `${share(row.count)}%` }"></span
              ></span>
              <span class="conn-share-pct">{{ share(row.count) }}%</span>
            </td>
          </tr>
          <tr v-if="!shown.length || total === 0">
            <td colspan="3" class="conn-muted conn-share-empty">{{ props.emptyText }}</td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>
