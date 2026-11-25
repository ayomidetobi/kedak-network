<script setup lang="ts">
import { computed } from 'vue'
import Select from 'primevue/select'
import { PAGE_SIZES } from '../composables/useListControls'

/** Pagination footer (`.ops-pagination`): page size, "21–40 of 75", previous / next. */
const page = defineModel<number>('page', { required: true })
const pageSize = defineModel<number>('pageSize', { required: true })
const props = withDefaults(defineProps<{ total: number; noun?: string; idPrefix?: string }>(), {
  noun: 'items',
  idPrefix: 'pager',
})

const pages = computed(() => Math.max(1, Math.ceil(props.total / pageSize.value)))
const first = computed(() => (props.total ? (page.value - 1) * pageSize.value + 1 : 0))
const last = computed(() => Math.min(props.total, page.value * pageSize.value))
const sizes = PAGE_SIZES.map((value) => ({ value, label: String(value) }))
</script>

<template>
  <nav class="ops-pagination conn-pager" :aria-label="`${noun} pages`">
    <span class="ops-page-size">
      <span :id="`${props.idPrefix}-size-label`">Show</span>
      <Select
        v-model="pageSize"
        :options="sizes"
        option-label="label"
        option-value="value"
        class="kedak-select kedak-select--small"
        :aria-labelledby="`${props.idPrefix}-size-label`"
        @change="page = 1"
      />
    </span>
    <p class="ops-page-status" aria-live="polite">
      {{ first }}–{{ last }} of {{ props.total }} {{ noun }}
    </p>
    <span class="ops-page-buttons">
      <button type="button" :disabled="page <= 1" @click="page -= 1">
        <i class="pi pi-chevron-left" aria-hidden="true"></i> Previous
      </button>
      <button type="button" :disabled="page >= pages" @click="page += 1">
        Next <i class="pi pi-chevron-right" aria-hidden="true"></i>
      </button>
    </span>
  </nav>
</template>
