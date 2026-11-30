<script setup lang="ts">
import { computed } from 'vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import CartButton from '../components/CartButton.vue'
import ProductCard from '../components/ProductCard.vue'
import { useProducts } from '../queries'

/** /shop: the published products (GET /products). */
const query = useProducts()
const products = computed(() => query.data.value ?? [])
const loadError = computed(() =>
  query.isError.value ? errorMessage(query.error.value, 'The shop couldn’t load.') : '',
)
</script>

<template>
  <main class="journey-main ops-main connect-page shop-page">
    <PageHeader
      eyebrow="KEDAK / SHOP"
      title="Shop."
      intro="Kedak NFC cards, tags and accessories that open your Kedak Connect profile with a tap."
    >
      <template #actions><CartButton /></template>
    </PageHeader>

    <NoticePanel v-if="loadError" tone="warning" title="The shop couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <section v-else aria-labelledby="shop-products-title">
      <h2 id="shop-products-title" class="visually-hidden">Products</h2>
      <ul class="shop-grid">
        <SkeletonRows v-if="query.isPending.value" :rows="6" label="Loading products">
          <ProductCard loading />
        </SkeletonRows>
        <template v-else>
          <ProductCard v-for="product in products" :key="product.slug" :product="product" />
        </template>
      </ul>
      <div v-if="!query.isPending.value && !products.length" class="info-card">
        <EmptyState
          icon="pi pi-shopping-bag"
          title="Nothing in the shop yet"
          text="New products are on the way. Check back soon."
        />
      </div>
    </section>
  </main>
</template>
