<script setup lang="ts">
import Button from 'primevue/button'

/** One gift option: header, selectors (default slot), price, inclusions and a Buy button. */
defineProps<{
  id: string
  eyebrow: string
  title: string
  icon: string
  price: string
  priceNote: string
  includes: string[]
  featured?: boolean
}>()

defineEmits<{ buy: [] }>()
</script>

<template>
  <article class="gf-option" :class="{ 'is-featured': featured }" :aria-labelledby="`${id}-title`">
    <header class="gf-option-head">
      <span class="mk-icon-tile" aria-hidden="true"><i :class="icon"></i></span>
      <div>
        <p class="eyebrow gf-option-eyebrow">{{ eyebrow }}</p>
        <h3 :id="`${id}-title`" class="gf-option-title">{{ title }}</h3>
      </div>
    </header>
    <div class="gf-option-controls"><slot /></div>
    <p class="gf-option-price" aria-live="polite">
      <strong>{{ price }}</strong>
      <span>{{ priceNote }}</span>
    </p>
    <ul class="mk-checks gf-option-list">
      <li v-for="item in includes" :key="item">
        <i class="pi pi-check" aria-hidden="true"></i>
        <span>{{ item }}</span>
      </li>
    </ul>
    <Button class="kedak-action gf-option-buy" label="Buy gift" @click="$emit('buy')" />
  </article>
</template>
