<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatNumber } from '../../../../utils/format'
import { formatMoney } from '../../format'
import type { StaffProduct } from '../../services/shop'

/** One product in the ops catalogue list. `loading` = same row with placeholders. */
const props = withDefaults(defineProps<{ product?: StaffProduct | null; loading?: boolean }>(), {
  product: null,
  loading: false,
})
</script>

<template>
  <li class="ops-shop-product-row">
    <component
      :is="props.product ? RouterLink : 'div'"
      :to="
        props.product
          ? { name: 'ops-shop-product', params: { slug: props.product.slug } }
          : undefined
      "
      class="ops-row"
    >
      <span
        class="ops-shop-thumb"
        :class="{ 'is-empty': !props.product?.images[0] }"
        aria-hidden="true"
      >
        <img v-if="props.product?.images[0]" :src="props.product.images[0].url" alt="" />
        <i v-else-if="!props.loading" class="pi pi-image"></i>
      </span>
      <span class="ops-row-main">
        <strong>
          <SkeletonText v-if="!props.product" width="9rem" />
          <template v-else>{{ props.product.name }}</template>
        </strong>
        <small>
          <SkeletonText v-if="!props.product" width="7rem" />
          <template v-else>{{ props.product.slug }}</template>
        </small>
      </span>
      <span class="ops-row-meta ops-shop-price">
        <strong>
          <SkeletonText v-if="!props.product" width="3rem" />
          <template v-else>{{ formatMoney(props.product.price) }}</template>
        </strong>
      </span>
      <span class="ops-shop-flags">
        <span v-if="!props.product" class="ops-badge is-neutral" aria-hidden="true"
          ><SkeletonText width="4rem"
        /></span>
        <template v-else>
          <span class="ops-badge" :class="props.product.isPublished ? 'is-ok' : 'is-neutral'">
            <i
              :class="props.product.isPublished ? 'pi pi-eye' : 'pi pi-eye-slash'"
              aria-hidden="true"
            ></i
            >{{ props.product.isPublished ? 'Published' : 'Hidden' }}
          </span>
          <span v-if="!props.product.inStock" class="ops-badge is-warn">
            <i class="pi pi-times" aria-hidden="true"></i>Out of stock
          </span>
          <span v-if="props.product.proMonths" class="ops-badge is-info">
            <i class="pi pi-gift" aria-hidden="true"></i>{{ props.product.proMonths }} mo Pro
          </span>
        </template>
      </span>
      <span class="ops-row-meta ops-shop-orders">
        <small>
          <SkeletonText v-if="!props.product" width="4rem" />
          <template v-else
            >{{ formatNumber(props.product.orderCount) }} order{{
              props.product.orderCount === 1 ? '' : 's'
            }}</template
          >
        </small>
      </span>
      <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
