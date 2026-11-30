<script setup lang="ts">
import { storeToRefs } from 'pinia'
import Button from 'primevue/button'
import { useShopCart } from '../cart'

/** "Cart (3)" link for the shop pages' header. */
const { count } = storeToRefs(useShopCart())
</script>

<template>
  <Button
    as="router-link"
    :to="{ name: 'shop-cart' }"
    class="kedak-outline-action shop-cart-button"
    severity="secondary"
    outlined
    icon="pi pi-shopping-bag"
    :label="count ? `Cart (${count})` : 'Cart'"
    :aria-label="count ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart, empty'"
  />
</template>
