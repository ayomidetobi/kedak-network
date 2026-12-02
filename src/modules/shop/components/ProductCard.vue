<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import GiftBundleBadge from './GiftBundleBadge.vue'
import { formatMoney } from '../utils'
import type { Product } from '../types'

/** One product tile in the shop grid. `loading` = same tile with placeholders. */
const props = withDefaults(defineProps<{ product?: Product | null; loading?: boolean }>(), {
  product: null,
  loading: false,
})
</script>

<template>
  <li class="shop-tile">
    <component
      :is="props.product ? RouterLink : 'div'"
      :to="
        props.product ? { name: 'shop-product', params: { slug: props.product.slug } } : undefined
      "
      class="shop-tile-link"
    >
      <span class="shop-tile-media" :class="{ 'is-empty': !props.product?.images[0] }">
        <img
          v-if="props.product?.images[0]"
          :src="props.product.images[0].url"
          :alt="props.product.images[0].alt || props.product.name"
          loading="lazy"
        />
        <i v-else-if="!props.loading" class="pi pi-image" aria-hidden="true"></i>
        <GiftBundleBadge
          v-if="props.product?.proMonths"
          :months="props.product.proMonths"
          class="shop-tile-gift"
        />
      </span>
      <span class="shop-tile-body">
        <strong class="shop-tile-name">
          <SkeletonText v-if="props.loading || !props.product" width="9rem" />
          <template v-else>{{ props.product.name }}</template>
        </strong>
        <small class="shop-tile-summary">
          <SkeletonText v-if="props.loading || !props.product" width="100%" />
          <template v-else>{{ props.product.summary }}</template>
        </small>
        <span class="shop-tile-foot">
          <strong class="price-text">
            <SkeletonText v-if="props.loading || !props.product" width="3.5rem" />
            <template v-else>{{ formatMoney(props.product.price) }}</template>
          </strong>
          <span v-if="props.loading || !props.product" class="stock-badge" aria-hidden="true">
            <SkeletonText width="4rem" />
          </span>
          <span v-else class="stock-badge" :class="{ 'is-out-of-stock': !props.product.inStock }">
            <i
              :class="props.product.inStock ? 'pi pi-check' : 'pi pi-times'"
              aria-hidden="true"
            ></i>
            {{ props.product.inStock ? 'In stock' : 'Out of stock' }}
          </span>
        </span>
      </span>
    </component>
  </li>
</template>
