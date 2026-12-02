<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import TextLink from '../../../components/TextLink.vue'
import { errorMessage } from '../../../services/errors'
import { formatDate } from '../../../utils/format'
import { useMyShopOrders } from '../queries'
import { formatMoney } from '../utils'
import OrderStatusPill from './OrderStatusPill.vue'

/** Settings → "Shop orders": the signed-in member's shop orders (GET /account/orders). */
const query = useMyShopOrders()
const orders = computed(() => query.data.value?.pages.flatMap((page) => page.data) ?? [])
</script>

<template>
  <section id="settings-shop" class="info-card ops-panel" aria-labelledby="settings-shop-title">
    <h2 id="settings-shop-title">Shop orders</h2>
    <p v-if="query.isError.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
      <span>{{ errorMessage(query.error.value, 'Your orders couldn’t load.') }}</span>
    </p>
    <ul v-else class="ops-rows shop-my-orders">
      <SkeletonRows v-if="query.isPending.value" :rows="2" label="Loading your orders">
        <li>
          <div class="ops-row shop-my-order">
            <span class="ops-row-main">
              <strong><SkeletonText width="5rem" /></strong>
              <small><SkeletonText width="10rem" /></small>
            </span>
            <span class="ops-row-meta"
              ><strong><SkeletonText width="3rem" /></strong
            ></span>
            <OrderStatusPill loading />
          </div>
        </li>
      </SkeletonRows>
      <li v-for="order in orders" v-else :key="order.id">
        <RouterLink
          :to="{ name: 'shop-order', params: { reference: order.id } }"
          class="ops-row shop-my-order"
        >
          <span class="ops-row-main">
            <strong>{{ order.id }}</strong>
            <small>{{ formatDate(order.placedAt) }} · {{ order.itemsSummary }}</small>
          </span>
          <span class="ops-row-meta shop-my-order-total"
            ><strong>{{ formatMoney(order.total) }}</strong
            ><small
              v-if="order.discount && order.discount.amount > 0"
              class="shop-my-order-discount"
              >−{{ formatMoney(order.discount)
              }}<template v-if="order.couponCode"> ({{ order.couponCode }})</template></small
            ></span
          >
          <OrderStatusPill :status="order.status" />
        </RouterLink>
      </li>
    </ul>
    <p
      v-if="!query.isPending.value && !query.isError.value && !orders.length"
      class="settings-note"
    >
      <i class="pi pi-shopping-bag" aria-hidden="true"></i>
      <span>No shop orders yet.</span>
    </p>
    <div class="shop-my-orders-foot">
      <Button
        v-if="query.hasNextPage.value"
        class="kedak-outline-action"
        severity="secondary"
        outlined
        label="Show more"
        :loading="query.isFetchingNextPage.value"
        @click="query.fetchNextPage()"
      />
      <TextLink :to="{ name: 'shop' }">Visit the shop</TextLink>
    </div>
  </section>
</template>
