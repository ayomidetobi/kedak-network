<script setup lang="ts">
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { formatDateTime } from '../../../utils/format'

export interface ActivityItem {
  id: string
  icon: string
  title: string
  at: string
}

/** A short vertical timeline (contact activity, lead history), newest first. */
const props = withDefaults(defineProps<{ items?: ActivityItem[]; loading?: boolean }>(), {
  items: () => [],
  loading: false,
})
</script>

<template>
  <ol class="conn-timeline">
    <SkeletonRows v-if="props.loading" :rows="3" label="Loading activity">
      <li class="conn-timeline-item">
        <span class="conn-timeline-dot" aria-hidden="true"></span>
        <span class="conn-timeline-copy">
          <strong><SkeletonText width="10rem" /></strong>
          <small><SkeletonText width="6rem" /></small>
        </span>
      </li>
    </SkeletonRows>
    <li v-for="item in props.items" v-else :key="item.id" class="conn-timeline-item">
      <span class="conn-timeline-dot" aria-hidden="true"><i :class="item.icon"></i></span>
      <span class="conn-timeline-copy">
        <strong>{{ item.title }}</strong>
        <small>{{ formatDateTime(item.at) }}</small>
      </span>
    </li>
  </ol>
</template>
