<script setup lang="ts">
import Skeleton from 'primevue/skeleton'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { tileStyle, type ConnectTile } from './platformStyles'

/** "Connect with me": a 4-column grid of pastel brand tiles (contact methods, then socials). */
const props = withDefaults(defineProps<{ tiles: ConnectTile[]; loading?: boolean }>(), {
  loading: false,
})
const emit = defineEmits<{ link: [id: string] }>()
</script>

<template>
  <ul v-if="props.loading" class="pp-tiles" aria-hidden="true">
    <li v-for="n in 4" :key="n">
      <span class="pp-tile">
        <Skeleton width="var(--pp-tile)" height="var(--pp-tile)" class="pp-tile-icon is-skeleton" />
        <small><SkeletonText width="3rem" /></small>
      </span>
    </li>
  </ul>
  <ul v-else class="pp-tiles">
    <li v-for="tile in props.tiles" :key="tile.id">
      <a
        :href="tile.href"
        class="pp-tile"
        :aria-label="tile.title"
        :target="tile.external ? '_blank' : undefined"
        :rel="tile.external ? 'noopener' : undefined"
        @click="emit('link', tile.id)"
      >
        <span class="pp-tile-icon" :style="tileStyle(tile.kind)"
          ><i :class="tile.icon" aria-hidden="true"></i
        ></span>
        <small aria-hidden="true">{{ tile.label }}</small>
      </a>
    </li>
  </ul>
</template>
