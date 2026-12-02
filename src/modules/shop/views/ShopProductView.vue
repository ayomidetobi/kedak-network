<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useProfiles } from '../../../queries/profiles'
import { errorMessage, NotFoundError } from '../../../services/errors'
import { useAuthStore } from '../../../stores/auth'
import { useShopCart } from '../cart'
import CartButton from '../components/CartButton.vue'
import GiftBundleBadge from '../components/GiftBundleBadge.vue'
import PersonalisationForm from '../components/PersonalisationForm.vue'
import ProductGallery from '../components/ProductGallery.vue'
import QuantityStepper from '../components/QuantityStepper.vue'
import {
  draftToPersonalisation,
  emptyDraft,
  PERSONALISATION_LABELS,
  validateDraft,
  type PersonalisationDraft,
} from '../personalisation'
import { useProduct } from '../queries'
import { formatMoney } from '../utils'
import { proMonthsLabel } from '../../../marketing/gift/gift'

/**
 * /shop/:slug: photos, price, summary, what's included, description, the personalisation form
 * for the product's type, quantity and "Add to cart". Profile products are prefilled from the
 * signed-in member's primary Kedak Connect profile.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()
const cart = useShopCart()

const slug = computed(() => String(route.params.slug ?? ''))
const query = useProduct(slug)
const product = computed(() => query.data.value ?? null)
const loading = computed(() => query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.isError.value && !notFound.value
    ? errorMessage(query.error.value, 'This product couldn’t load.')
    : '',
)

const draft = ref<PersonalisationDraft>(emptyDraft())
const quantity = ref(1)
const errors = ref<Record<string, string>>({})
const formError = ref('')
watch(slug, () => {
  draft.value = emptyDraft()
  quantity.value = 1
  errors.value = {}
  formError.value = ''
})

// Prefill the profile card from the primary Connect profile (only empty fields, once).
const profiles = useProfiles(() => auth.isSignedIn && product.value?.personalisation === 'profile')
watch(
  () => profiles.data.value,
  (list) => {
    const primary = list?.find((profile) => profile.isPrimary) ?? list?.[0]
    if (!primary) return
    const origin =
      window.location.protocol === 'https:' ? window.location.origin : 'https://kedak.site'
    const current = draft.value
    draft.value = {
      ...current,
      fullName: current.fullName || primary.fullName || '',
      jobTitle: current.jobTitle || primary.jobTitle || '',
      company: current.company || primary.company || '',
      profileUrl:
        current.profileUrl ||
        (primary.slug && primary.isPublished ? `${origin}/@${primary.slug}` : ''),
    }
  },
  { immediate: true },
)

watch(
  draft,
  () => {
    if (Object.keys(errors.value).length && product.value)
      errors.value = validateDraft(product.value.personalisation, draft.value)
  },
  { deep: true },
)

function addToCart() {
  const item = product.value
  if (!item || !item.inStock) return
  formError.value = ''
  errors.value = validateDraft(item.personalisation, draft.value)
  if (Object.keys(errors.value).length) return
  const added = cart.add({
    slug: item.slug,
    name: item.name,
    imageUrl: item.images[0]?.url ?? null,
    type: item.personalisation,
    personalisation: draftToPersonalisation(item.personalisation, draft.value),
    logo: draft.value.logo ? { id: draft.value.logo.id, name: draft.value.logo.name } : null,
    quantity: quantity.value,
    unitPrice: item.price,
  })
  if (!added) {
    formError.value = 'Your cart is full (20 items). Check out or remove something first.'
    return
  }
  toast.add({ severity: 'success', summary: `${item.name} added to your cart`, life: 2400 })
  void router.push({ name: 'shop-cart' })
}
</script>

<template>
  <main class="journey-main ops-main connect-page shop-page shop-product-page">
    <div class="shop-product-top">
      <TextLink :to="{ name: 'shop' }" direction="back">All products</TextLink>
      <CartButton />
    </div>

    <NoticePanel
      v-if="notFound"
      :level="1"
      tone="info"
      icon="pi pi-search"
      title="This product isn’t available."
    >
      <p>It may have sold out or been taken off the shop.</p>
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'shop' }"
          class="kedak-action"
          label="See all products"
        />
      </template>
    </NoticePanel>
    <NoticePanel
      v-else-if="loadError"
      :level="1"
      tone="warning"
      title="This product couldn’t load."
    >
      <p>{{ loadError }}</p>
    </NoticePanel>

    <template v-else>
      <div class="shop-product">
        <ProductGallery
          :images="product?.images ?? []"
          :name="product?.name ?? ''"
          :loading="loading"
        />

        <div class="shop-product-info">
          <p class="eyebrow">
            KEDAK / SHOP ·
            <SkeletonText v-if="loading" width="6rem" />
            <template v-else-if="product">{{
              PERSONALISATION_LABELS[product.personalisation].toUpperCase()
            }}</template>
          </p>
          <h1 class="page-title shop-product-name">
            <SkeletonText v-if="loading" width="14rem" />
            <template v-else>{{ product?.name }}</template>
          </h1>
          <div class="shop-product-price-row">
            <strong class="shop-product-price">
              <SkeletonText v-if="loading" width="4rem" />
              <template v-else-if="product">{{ formatMoney(product.price) }}</template>
            </strong>
            <span v-if="loading" class="stock-badge" aria-hidden="true"
              ><SkeletonText width="4rem"
            /></span>
            <span
              v-else-if="product"
              class="stock-badge"
              :class="{ 'is-out-of-stock': !product.inStock }"
            >
              <i :class="product.inStock ? 'pi pi-check' : 'pi pi-times'" aria-hidden="true"></i>
              {{ product.inStock ? 'In stock' : 'Out of stock' }}
            </span>
            <GiftBundleBadge v-if="product?.proMonths" :months="product.proMonths" />
          </div>
          <p v-if="product?.proMonths" class="settings-note shop-gift-note">
            <i class="pi pi-gift" aria-hidden="true"></i>
            <span
              >Includes a code for {{ proMonthsLabel(product.proMonths, 'Kedak Connect Pro') }}.
              Once your order is paid, the code is on your order page and in your receipt, ready to
              pass on. <RouterLink :to="{ name: 'gift' }">How gifting works</RouterLink></span
            >
          </p>
          <p class="intro-copy shop-product-summary">
            <template v-if="loading"
              ><SkeletonText width="100%" /><br /><SkeletonText width="70%"
            /></template>
            <template v-else>{{ product?.summary }}</template>
          </p>

          <form class="shop-buy" novalidate @submit.prevent="addToCart">
            <PersonalisationForm
              v-if="product"
              v-model="draft"
              :type="product.personalisation"
              :errors="errors"
              :disabled="!product.inStock"
            />
            <div class="shop-buy-row">
              <QuantityStepper v-model="quantity" :disabled="!product?.inStock" />
              <Button
                type="submit"
                class="kedak-action shop-add-button"
                icon="pi pi-shopping-bag"
                :label="product && !product.inStock ? 'Out of stock' : 'Add to cart'"
                :disabled="!product || !product.inStock"
              />
            </div>
            <p v-if="product && !product.inStock" class="settings-note">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              <span>This product is out of stock right now. Please check back soon.</span>
            </p>
            <p v-if="formError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ formError }}</span>
            </p>
          </form>
        </div>
      </div>

      <div class="shop-product-details">
        <section class="info-card ops-panel" aria-labelledby="shop-included-title">
          <h2 id="shop-included-title">What’s included</h2>
          <ul class="shop-included">
            <template v-if="loading">
              <li v-for="index in 3" :key="index">
                <i class="pi pi-check" aria-hidden="true"></i
                ><span><SkeletonText :width="index === 2 ? '10rem' : '13rem'" /></span>
              </li>
            </template>
            <li v-for="(item, index) in product?.included ?? []" v-else :key="index">
              <i class="pi pi-check" aria-hidden="true"></i><span>{{ item }}</span>
            </li>
          </ul>
          <p v-if="product && !product.included.length" class="settings-note">
            Details coming soon.
          </p>
        </section>
        <section
          v-if="loading || product?.description"
          class="info-card ops-panel"
          aria-labelledby="shop-description-title"
        >
          <h2 id="shop-description-title">About it</h2>
          <p class="shop-description">
            <template v-if="loading"
              ><SkeletonText width="100%" /><br /><SkeletonText width="85%" /><br /><SkeletonText
                width="60%"
            /></template>
            <template v-else>{{ product?.description }}</template>
          </p>
        </section>
      </div>
    </template>
  </main>
</template>
