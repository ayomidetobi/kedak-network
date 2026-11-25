<script setup lang="ts">
import { computed } from 'vue'
import Select from 'primevue/select'

/** Page-size choice, "x–y of n" and previous/next (house `.ops-pagination`). */
const props = withDefaults(
  defineProps<{
    page: number
    pageSize: number
    total: number
    sizes?: number[]
    label?: string
  }>(),
  { sizes: () => [10, 20, 50], label: 'items' },
)
const emit = defineEmits<{ 'update:page': [page: number]; 'update:pageSize': [size: number] }>()

const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const from = computed(() => (props.total ? (props.page - 1) * props.pageSize + 1 : 0))
const to = computed(() => Math.min(props.total, props.page * props.pageSize))
const sizeOptions = computed(() =>
  props.sizes.map((size) => ({ value: size, label: String(size) })),
)
</script>

<template>
  <nav class="ops-pagination" :aria-label="`${label} pages`">
    <span class="ops-page-size">
      <span id="team-page-size-label">Per page</span>
      <Select
        :model-value="pageSize"
        :options="sizeOptions"
        option-label="label"
        option-value="value"
        class="kedak-select kedak-select--small"
        aria-labelledby="team-page-size-label"
        @update:model-value="(size: number) => emit('update:pageSize', size)"
      />
    </span>
    <p class="ops-page-status" aria-live="polite">{{ from }}–{{ to }} of {{ total }} {{ label }}</p>
    <span class="ops-page-buttons">
      <button type="button" :disabled="page <= 1" @click="emit('update:page', page - 1)">
        <i class="pi pi-chevron-left" aria-hidden="true"></i> Previous
      </button>
      <button type="button" :disabled="page >= pages" @click="emit('update:page', page + 1)">
        Next <i class="pi pi-chevron-right" aria-hidden="true"></i>
      </button>
    </span>
  </nav>
</template>
