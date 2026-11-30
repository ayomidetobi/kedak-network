<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import ShopProductRow from '../components/shop/ShopProductRow.vue'
import StoreCurrencyCard from '../components/shop/StoreCurrencyCard.vue'
import { useStaffProducts } from '../queries/shop'

/**
 * Shop products (/ops/shop/products): every product, published or hidden. Admins create and
 * edit (canEdit from the API); ops staff read.
 */
const query = useStaffProducts()
const products = computed(() => query.data.value?.data ?? [])
const canEdit = computed(() => query.data.value?.canEdit === true)
const loadError = computed(() =>
  query.isError.value ? errorMessage(query.error.value, 'Products couldn’t load.') : '',
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-shop-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SHOP / PRODUCTS"
      title="Shop products."
      intro="What the Kedak shop sells. A product shows on /shop once it’s published with a price."
    >
      <template v-if="canEdit" #actions>
        <Button
          as="router-link"
          :to="{ name: 'ops-shop-product-new' }"
          class="kedak-action"
          icon="pi pi-plus"
          label="New product"
        />
      </template>
    </PageHeader>

    <NoticePanel v-if="loadError" tone="warning" title="Products couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <section v-else class="info-card ops-panel ops-queue" aria-labelledby="ops-shop-products-title">
      <div class="ops-panel-head">
        <h2 id="ops-shop-products-title">Products</h2>
      </div>
      <p v-if="query.data.value && !canEdit" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>You can view the catalogue. Only an administrator can change it.</span>
      </p>
      <div class="ops-shop-head" aria-hidden="true">
        <span></span><span>Product</span><span>Price</span><span>Status</span><span>Orders</span>
      </div>
      <ul class="ops-rows">
        <SkeletonRows v-if="query.isPending.value" :rows="5" label="Loading products">
          <ShopProductRow loading />
        </SkeletonRows>
        <template v-else>
          <ShopProductRow v-for="product in products" :key="product.slug" :product="product" />
        </template>
      </ul>
      <EmptyState
        v-if="!query.isPending.value && !products.length"
        icon="pi pi-box"
        title="No products yet"
        :text="canEdit ? 'Add the first product to start selling.' : ''"
      />
    </section>

    <StoreCurrencyCard />
  </main>
</template>
