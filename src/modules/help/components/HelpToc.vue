<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

/** "On this page" links. Marks the heading currently in view and scrolls without changing the URL. */
const props = defineProps<{ items: { id: string; text: string }[]; titleId: string }>()

const active = ref(props.items[0]?.id ?? '')
let observer: IntersectionObserver | null = null

function observe() {
  observer?.disconnect()
  if (typeof IntersectionObserver === 'undefined') return
  active.value = props.items[0]?.id ?? ''
  observer = new IntersectionObserver(
    (records) => {
      const visible = records
        .filter((record) => record.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible[0]) active.value = visible[0].target.id
    },
    { rootMargin: '0px 0px -65% 0px' },
  )
  for (const item of props.items) {
    const el = document.getElementById(item.id)
    if (el) observer.observe(el)
  }
}

function go(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  el.focus({ preventScroll: true })
  active.value = id
}

onMounted(observe)
watch(
  () => props.items.map((item) => item.id).join('|'),
  async () => {
    await nextTick()
    observe()
  },
)
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <nav class="help-toc" :aria-labelledby="titleId">
    <h2 :id="titleId" class="help-aside-title">On this page</h2>
    <ul>
      <li v-for="item in items" :key="item.id">
        <a
          :href="`#${item.id}`"
          :class="{ 'is-active': active === item.id }"
          :aria-current="active === item.id ? 'location' : undefined"
          @click.prevent="go(item.id)"
          >{{ item.text }}</a
        >
      </li>
    </ul>
  </nav>
</template>
