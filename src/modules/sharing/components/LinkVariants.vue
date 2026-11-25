<script setup lang="ts">
import { computed } from 'vue'
import { useToast } from 'primevue/usetoast'
import CopyButton from '../../../components/CopyButton.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { linkVariants } from '../utils/links'

/** The profile link with the `src` variants (plain, NFC, email signature), each with copy. */
const props = withDefaults(defineProps<{ profileUrl: string; loading?: boolean }>(), {
  loading: false,
})
const toast = useToast()
const rows = computed(() => (props.profileUrl ? linkVariants(props.profileUrl) : []))
</script>

<template>
  <div class="sharing-variants" role="table" aria-label="Link variants">
    <div class="sharing-variant is-head" role="row">
      <span role="columnheader">Use</span>
      <span role="columnheader">Link</span>
      <span role="columnheader"><span class="visually-hidden">Copy</span></span>
    </div>
    <SkeletonRows v-if="loading || !rows.length" :rows="3" label="Loading links">
      <div class="sharing-variant" role="row">
        <span role="cell" class="sharing-variant-use">
          <span class="icon-tile icon-tile--small" aria-hidden="true"
            ><i class="pi pi-link"></i
          ></span>
          <span
            ><strong><SkeletonText width="7rem" /></strong
            ><small><SkeletonText width="12rem" /></small
          ></span>
        </span>
        <code role="cell"><SkeletonText width="14rem" /></code>
        <span role="cell"></span>
      </div>
    </SkeletonRows>
    <template v-else>
      <div v-for="row in rows" :key="row.key" class="sharing-variant" role="row">
        <span role="cell" class="sharing-variant-use">
          <span class="icon-tile icon-tile--small" aria-hidden="true"
            ><i :class="row.icon"></i
          ></span>
          <span>
            <strong>{{ row.label }}</strong>
            <small>{{ row.description }}</small>
          </span>
        </span>
        <code role="cell">{{ row.url }}</code>
        <span role="cell">
          <CopyButton
            :text="row.url"
            compact
            :aria-label="`Copy ${row.label.toLowerCase()}`"
            @copied="
              toast.add({
                severity: 'success',
                summary: 'Link copied',
                detail: row.label,
                life: 2400,
              })
            "
          />
        </span>
      </div>
    </template>
  </div>
</template>
