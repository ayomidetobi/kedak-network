<script setup lang="ts">
import { ref, useId } from 'vue'
import type { FaqItem } from '../types'

/** Accessible accordion: each question is a button with aria-expanded controlling its answer. */
defineProps<{ items: FaqItem[] }>()

const baseId = useId()
const open = ref<number | null>(0)

function toggle(index: number) {
  open.value = open.value === index ? null : index
}
</script>

<template>
  <div class="mk-faq">
    <div
      v-for="(item, index) in items"
      :key="item.question"
      class="mk-faq-item"
      :class="{ 'is-open': open === index }"
    >
      <h3 class="mk-faq-question">
        <button
          :id="`${baseId}-q${index}`"
          type="button"
          :aria-expanded="open === index"
          :aria-controls="`${baseId}-a${index}`"
          @click="toggle(index)"
        >
          <span>{{ item.question }}</span>
          <i class="pi pi-plus" aria-hidden="true"></i>
        </button>
      </h3>
      <div
        :id="`${baseId}-a${index}`"
        class="mk-faq-answer"
        role="region"
        :aria-labelledby="`${baseId}-q${index}`"
        :hidden="open !== index"
      >
        <p>{{ item.answer }}</p>
      </div>
    </div>
  </div>
</template>
