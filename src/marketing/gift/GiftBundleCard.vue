<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import SkeletonText from '../../components/skeletons/SkeletonText.vue'
import { formatMoney } from '../../modules/shop/utils'
import type { Product } from '../../modules/shop/types'
import { proMonthsLabel } from './gift'

/**
 * A gift bundle (a shop product with `proMonths` > 0) on the Gift page: photo, name, price in the
 * store currency, the Pro months it includes and Add to cart. Products that need personalising
 * open their shop page instead. `loading` = the same card with placeholders.
 */
const props = withDefaults(
  defineProps<{ product?: Product | null; loading?: boolean; featured?: boolean }>(),
  { product: null, loading: false, featured: false },
)
const emit = defineEmits<{ add: [product: Product] }>()

const image = computed(() => props.product?.images[0] ?? null)
const needsOptions = computed(() => props.product?.personalisation !== 'none')
const titleId = computed(() => `gift-bundle-${props.product?.slug ?? 'loading'}`)
</script>

<template>
  <article
    class="gf-option gf-bundle"
    :class="{ 'is-featured': props.featured }"
    :aria-labelledby="props.product ? titleId : undefined"
    :aria-busy="props.loading || undefined"
  >
    <span class="gf-bundle-media" :class="{ 'is-empty': !image }">
      <img
        v-if="image"
        :src="image.url"
        :alt="image.alt || props.product?.name || ''"
        loading="lazy"
      />
      <i v-else-if="!props.loading" class="pi pi-gift" aria-hidden="true"></i>
    </span>
    <header class="gf-option-head">
      <div>
        <p class="eyebrow gf-option-eyebrow">
          <SkeletonText v-if="!props.product" width="7rem" />
          <template v-else>GIFT BUNDLE</template>
        </p>
        <h3 :id="titleId" class="gf-option-title">
          <template v-if="!props.product"
            ><SkeletonText width="12rem" /><br /><SkeletonText width="7rem"
          /></template>
          <template v-else>{{ props.product.name }}</template>
        </h3>
      </div>
    </header>
    <p class="gf-option-price">
      <strong>
        <SkeletonText v-if="!props.product" width="5rem" />
        <template v-else>{{ formatMoney(props.product.price) }}</template>
      </strong>
      <span>
        <SkeletonText v-if="!props.product" width="11rem" />
        <template v-else
          >Includes
          {{ proMonthsLabel(props.product.proMonths ?? 0, 'Kedak Connect Pro') }}</template
        >
      </span>
    </p>
    <p class="gf-bundle-summary">
      <SkeletonText v-if="!props.product" width="100%" />
      <template v-else>{{ props.product.summary }}</template>
    </p>
    <ul v-if="props.product?.included.length" class="mk-checks gf-option-list">
      <li v-for="item in props.product.included.slice(0, 4)" :key="item">
        <i class="pi pi-check" aria-hidden="true"></i>
        <span>{{ item }}</span>
      </li>
    </ul>
    <ul v-else-if="!props.product" class="mk-checks gf-option-list" aria-hidden="true">
      <li v-for="index in 3" :key="index">
        <i class="pi pi-check"></i
        ><span><SkeletonText :width="index === 2 ? '9rem' : '7rem'" /></span>
      </li>
    </ul>
    <span v-if="!props.product" class="gf-bundle-action-skeleton" aria-hidden="true"></span>
    <Button
      v-else-if="!props.product.inStock"
      class="kedak-action gf-option-buy"
      label="Out of stock"
      disabled
    />
    <Button
      v-else-if="needsOptions"
      as="router-link"
      :to="{ name: 'shop-product', params: { slug: props.product.slug } }"
      class="kedak-action gf-option-buy"
      icon="pi pi-pencil"
      label="Personalise and add"
    />
    <Button
      v-else
      class="kedak-action gf-option-buy"
      icon="pi pi-shopping-bag"
      label="Add to cart"
      @click="emit('add', props.product)"
    />
  </article>
</template>
