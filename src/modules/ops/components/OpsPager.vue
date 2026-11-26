<script setup lang="ts">
import Select from 'primevue/select'
import { useId } from 'vue'
import { PAGE_SIZES, type PagerState } from '../composables/usePagedQuery'

/**
 * Cursor pager under an ops list (house `.ops-pagination`): page size (10/20/50/100, remembered
 * in localStorage `kedak-connect-ops-page-size`), "Page n · x–y of total" and Previous / Next.
 * Pass the object from usePagedQuery: `<OpsPager :paging="list" label="accounts" />`.
 * `scrollTo`: id of the list heading to bring into view after Next / Previous.
 */
const props = withDefaults(
  defineProps<{ paging: PagerState; label?: string; scrollTo?: string; showPageSize?: boolean }>(),
  { label: 'items', scrollTo: '', showPageSize: true },
)

const sizeLabelId = useId()
const sizeOptions = PAGE_SIZES.map((value) => ({ value, label: String(value) }))

function scroll() {
  if (props.scrollTo)
    document.getElementById(props.scrollTo)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
async function goNext() {
  await props.paging.next()
  scroll()
}
function setSize(size: number) {
  const paging = props.paging
  paging.pageSize.value = size
}
function goPrev() {
  props.paging.prev()
  scroll()
}
</script>

<template>
  <nav class="ops-pagination" :aria-label="`${props.label} pages`">
    <div v-if="props.showPageSize" class="ops-page-size">
      <span :id="sizeLabelId">Show</span>
      <Select
        :model-value="props.paging.pageSize.value"
        :options="sizeOptions"
        option-label="label"
        option-value="value"
        class="kedak-select kedak-select--small"
        :aria-labelledby="sizeLabelId"
        @update:model-value="setSize"
      />
      <span>per page</span>
    </div>
    <p class="ops-page-status" aria-live="polite">
      Page {{ props.paging.pageIndex.value + 1 }} · {{ props.paging.range.value.from }}–{{
        props.paging.range.value.to
      }}<template v-if="props.paging.total.value !== null">
        of {{ props.paging.total.value }}</template
      >
    </p>
    <div class="ops-page-buttons">
      <button
        type="button"
        :disabled="!props.paging.hasPrev.value"
        aria-label="Previous page"
        @click="goPrev"
      >
        <i class="pi pi-chevron-left" aria-hidden="true"></i>
        <span>Previous</span>
      </button>
      <button
        type="button"
        :disabled="!props.paging.hasNext.value || props.paging.loadingNext.value"
        :class="{ 'is-loading': props.paging.loadingNext.value }"
        aria-label="Next page"
        @click="goNext"
      >
        <span>Next</span>
        <i class="pi pi-chevron-right" aria-hidden="true"></i>
      </button>
    </div>
  </nav>
</template>
