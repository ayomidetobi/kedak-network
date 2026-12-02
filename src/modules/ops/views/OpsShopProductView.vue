<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage, fieldError, NotFoundError } from '../../../services/errors'
import { formatDateTime, formatNumber } from '../../../utils/format'
import { PERSONALISATION_LABELS } from '../../shop/personalisation'
import type { PersonalisationType } from '../../shop/types'
import ConfirmTyped from '../components/ConfirmTyped.vue'
import ProductImagesCard from '../components/shop/ProductImagesCard.vue'
import { formatMoney, parseMoneyInput } from '../format'
import {
  useCreateProduct,
  useDeleteProduct,
  useStaffProduct,
  useStaffProducts,
  useUpdateProduct,
} from '../queries/shop'
import { PRODUCT_LIMITS, type ProductInput } from '../services/shop'

/**
 * One shop product (/ops/shop/products/:slug) or a new one (/ops/shop/products/new): every
 * field, the included bullets, personalisation type, photos, publish toggle and delete (only
 * when never ordered). Admins edit (`canEdit` from the list response); ops staff read.
 * `proMonths` > 0 makes it a gift bundle: each unit sold issues a Kedak Connect Pro code.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()

const isNew = computed(() => route.name === 'ops-shop-product-new')
const slug = computed(() => (isNew.value ? null : String(route.params.slug ?? '')))
const list = useStaffProducts()
const query = useStaffProduct(slug)
const product = computed(() => (isNew.value ? null : (query.data.value ?? null)))
const loading = computed(() => !isNew.value && query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.error.value && !notFound.value
    ? errorMessage(query.error.value, 'The product couldn’t load.')
    : '',
)
const currency = computed(() => list.data.value?.currency ?? product.value?.price.currency ?? '')
const canEdit = computed(() => product.value?.canEdit === true || list.data.value?.canEdit === true)

const PERSONALISATIONS = (Object.keys(PERSONALISATION_LABELS) as PersonalisationType[]).map(
  (value) => ({
    value,
    label:
      value === 'none'
        ? 'None (sold as is)'
        : value === 'name-logo'
          ? 'Name and/or logo'
          : 'Profile card details',
  }),
)

interface FormState {
  slug: string
  name: string
  summary: string
  description: string
  included: string[]
  price: string
  inStock: boolean
  isPublished: boolean
  displayOrder: string
  personalisation: PersonalisationType
  proMonths: string
}
const form = reactive<FormState>({
  slug: '',
  name: '',
  summary: '',
  description: '',
  included: [],
  price: '',
  inStock: true,
  isPublished: false,
  displayOrder: '0',
  personalisation: 'none',
  proMonths: '0',
})
function fill() {
  const p = product.value
  if (!p) return
  Object.assign(form, {
    slug: p.slug,
    name: p.name,
    summary: p.summary,
    description: p.description,
    included: [...p.included],
    price: (p.priceAmount / 100).toFixed(2),
    inStock: p.inStock,
    isPublished: p.isPublished,
    displayOrder: String(p.displayOrder),
    personalisation: p.personalisation,
    proMonths: String(p.proMonths ?? 0),
  })
}
const dirty = ref(false)
watch(
  product,
  (value, old) => {
    if (value && (!old || old.slug !== value.slug || !dirty.value)) fill()
  },
  { immediate: true },
)

const localErrors = ref<Record<string, string>>({})
function validate(): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim()))
    errors.slug = 'Lowercase letters, numbers and hyphens (e.g. smart-stand).'
  if (!form.name.trim()) errors.name = 'Enter a name.'
  const price = parseMoneyInput(form.price)
  if (price === null || price > PRODUCT_LIMITS.priceMax)
    errors.priceAmount = 'Enter a price, e.g. 29.00.'
  else if (form.isPublished && price === 0) errors.isPublished = 'Set a price before publishing.'
  if (!/^-?\d+$/.test(form.displayOrder.trim())) errors.displayOrder = 'A whole number.'
  const months = form.proMonths.trim()
  if (!/^\d+$/.test(months) || Number(months) > PRODUCT_LIMITS.proMonthsMax)
    errors.proMonths = `A whole number from 0 to ${PRODUCT_LIMITS.proMonthsMax}.`
  if (form.included.some((item) => item.trim().length > PRODUCT_LIMITS.includedItem))
    errors.included = `Each line up to ${PRODUCT_LIMITS.includedItem} characters.`
  return errors
}

function input(): ProductInput {
  return {
    slug: form.slug.trim(),
    name: form.name.trim(),
    summary: form.summary.trim(),
    description: form.description.trim(),
    included: form.included.map((item) => item.trim()).filter(Boolean),
    priceAmount: parseMoneyInput(form.price) ?? 0,
    inStock: form.inStock,
    isPublished: form.isPublished,
    displayOrder: Number(form.displayOrder.trim()),
    personalisation: form.personalisation,
    proMonths: Number(form.proMonths.trim()),
  }
}

const create = useCreateProduct()
const update = useUpdateProduct()
const saving = computed(() => create.isPending.value || update.isPending.value)
const saveError = computed(() => create.error.value ?? update.error.value)
const err = (field: string) => localErrors.value[field] || fieldError(saveError.value, field)
const formError = ref('')

async function save() {
  formError.value = ''
  localErrors.value = validate()
  if (Object.keys(localErrors.value).length) {
    formError.value = 'Check the highlighted fields.'
    return
  }
  try {
    if (isNew.value) {
      const created = await create.mutateAsync(input())
      dirty.value = false
      toast.add({ severity: 'success', summary: 'Product created', life: 2400 })
      void router.replace({ name: 'ops-shop-product', params: { slug: created.slug } })
    } else if (product.value) {
      const { slug: _slug, ...changes } = input()
      await update.mutateAsync({ slug: product.value.slug, changes })
      dirty.value = false
      toast.add({ severity: 'success', summary: 'Changes saved', life: 2400 })
    }
  } catch (cause) {
    formError.value = errorMessage(cause, 'The product couldn’t be saved.')
  }
}

function resetForm() {
  localErrors.value = {}
  formError.value = ''
  create.reset()
  update.reset()
  dirty.value = false
  if (isNew.value) void router.push({ name: 'ops-shop-products' })
  else fill()
}

// Included bullets
function addBullet() {
  if (form.included.length < PRODUCT_LIMITS.included) form.included.push('')
  dirty.value = true
}
function removeBullet(index: number) {
  form.included.splice(index, 1)
  dirty.value = true
}
function moveBullet(index: number, by: number) {
  const target = index + by
  if (target < 0 || target >= form.included.length) return
  const [item] = form.included.splice(index, 1)
  form.included.splice(target, 0, item!)
  dirty.value = true
}

// Quick publish toggle (saved at once)
const toggleError = ref('')
async function togglePublished() {
  const p = product.value
  if (!p) return
  toggleError.value = ''
  try {
    const next = !p.isPublished
    await update.mutateAsync({ slug: p.slug, changes: { isPublished: next } })
    form.isPublished = next
    toast.add({
      severity: 'success',
      summary: next ? 'Published' : 'Hidden from the shop',
      life: 2400,
    })
  } catch (cause) {
    toggleError.value =
      fieldError(cause, 'isPublished') || errorMessage(cause, 'That couldn’t be changed.')
  }
}

// Delete
const deleteOpen = ref(false)
const remove = useDeleteProduct()
const deleteError = computed(() =>
  remove.error.value ? errorMessage(remove.error.value, 'The product couldn’t be deleted.') : '',
)
async function onDelete() {
  if (!product.value) return
  try {
    await remove.mutateAsync(product.value.slug)
    deleteOpen.value = false
    toast.add({ severity: 'success', summary: 'Product deleted', life: 2400 })
    void router.push({ name: 'ops-shop-products' })
  } catch {
    // shown in the dialog
  }
}

const readOnly = computed(() => !canEdit.value)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-shop-product-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SHOP / PRODUCTS"
      :title="
        isNew
          ? 'New product.'
          : product
            ? `${product.name}.`
            : loading
              ? 'Product.'
              : 'Product not found.'
      "
      :intro="
        isNew
          ? 'Hidden until you publish it. Add photos after creating it.'
          : 'A product in the Kedak shop.'
      "
    >
      <template #below>
        <TextLink :to="{ name: 'ops-shop-products' }" direction="back">All products</TextLink>
      </template>
    </PageHeader>

    <NoticePanel v-if="notFound" tone="warning" title="That product no longer exists">
      <p>It may have been deleted.</p>
    </NoticePanel>
    <NoticePanel v-else-if="loadError" tone="warning" title="The product couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>
    <NoticePanel
      v-else-if="isNew && list.data.value && !canEdit"
      tone="info"
      title="Only an administrator can add products"
    >
      <p>You can view the catalogue.</p>
    </NoticePanel>

    <div v-else class="order-layout">
      <div class="order-primary">
        <p v-if="!isNew && list.data.value && readOnly" class="settings-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span>You can view this product. Only an administrator can change it.</span>
        </p>
        <form
          class="info-card ops-panel ops-form ops-shop-form"
          novalidate
          :aria-busy="loading || undefined"
          @submit.prevent="save"
          @input="dirty = true"
        >
          <h2>Details</h2>
          <fieldset :disabled="readOnly || loading" class="ops-shop-fieldset">
            <div class="ops-shop-grid">
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="product-name"
                    v-model="form.name"
                    :maxlength="PRODUCT_LIMITS.name"
                    :invalid="Boolean(err('name'))"
                  />
                  <label for="product-name">Name</label>
                </FloatLabel>
                <small v-if="err('name')" class="ops-field-error">{{ err('name') }}</small>
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="product-slug"
                    v-model="form.slug"
                    :maxlength="PRODUCT_LIMITS.slug"
                    :disabled="!isNew"
                    :invalid="Boolean(err('slug'))"
                  />
                  <label for="product-slug">Slug (URL: /shop/{{ form.slug || '…' }})</label>
                </FloatLabel>
                <small v-if="err('slug')" class="ops-field-error">{{ err('slug') }}</small>
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="product-price"
                    v-model="form.price"
                    inputmode="decimal"
                    :invalid="Boolean(err('priceAmount'))"
                  />
                  <label for="product-price">Price ({{ currency }})</label>
                </FloatLabel>
                <small v-if="err('priceAmount')" class="ops-field-error">{{
                  err('priceAmount')
                }}</small>
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="product-order"
                    v-model="form.displayOrder"
                    inputmode="numeric"
                    :invalid="Boolean(err('displayOrder'))"
                  />
                  <label for="product-order">Display order (lower first)</label>
                </FloatLabel>
                <small v-if="err('displayOrder')" class="ops-field-error">{{
                  err('displayOrder')
                }}</small>
              </div>
              <div class="people-field ops-shop-wide">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="product-summary"
                    v-model="form.summary"
                    :maxlength="PRODUCT_LIMITS.summary"
                    :invalid="Boolean(err('summary'))"
                  />
                  <label for="product-summary">Summary (one line on the shop grid)</label>
                </FloatLabel>
                <small v-if="err('summary')" class="ops-field-error">{{ err('summary') }}</small>
              </div>
              <div class="people-field ops-shop-wide">
                <FloatLabel class="checkout-float-label" variant="in">
                  <Textarea
                    id="product-description"
                    v-model="form.description"
                    rows="4"
                    auto-resize
                    :maxlength="PRODUCT_LIMITS.description"
                    :invalid="Boolean(err('description'))"
                  />
                  <label for="product-description">Description (optional)</label>
                </FloatLabel>
                <small v-if="err('description')" class="ops-field-error">{{
                  err('description')
                }}</small>
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="product-pro-months"
                    v-model="form.proMonths"
                    inputmode="numeric"
                    maxlength="2"
                    :invalid="Boolean(err('proMonths'))"
                    aria-describedby="product-pro-months-note"
                  />
                  <label for="product-pro-months">Gift bundle: months of Pro included</label>
                </FloatLabel>
                <small v-if="err('proMonths')" class="ops-field-error">{{
                  err('proMonths')
                }}</small>
                <small v-else id="product-pro-months-note" class="ops-field-hint"
                  >0 = not a bundle. Above 0, each unit sold on a paid order issues a Kedak Connect
                  Pro code.</small
                >
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <Select
                    v-model="form.personalisation"
                    input-id="product-personalisation"
                    :options="PERSONALISATIONS"
                    option-label="label"
                    option-value="value"
                    class="kedak-select"
                    :disabled="readOnly || loading"
                    @change="dirty = true"
                  />
                  <label for="product-personalisation">Personalisation</label>
                </FloatLabel>
                <small v-if="err('personalisation')" class="ops-field-error">{{
                  err('personalisation')
                }}</small>
              </div>
            </div>

            <div class="ops-shop-bullets">
              <span class="people-label">What’s included</span>
              <ol v-if="form.included.length" class="ops-shop-bullet-list">
                <li v-for="(_, index) in form.included" :key="index">
                  <InputText
                    v-model="form.included[index]"
                    :maxlength="PRODUCT_LIMITS.includedItem"
                    :aria-label="`Included item ${index + 1}`"
                  />
                  <button
                    v-if="!readOnly"
                    type="button"
                    class="ops-icon-button"
                    :disabled="index === 0"
                    :aria-label="`Move item ${index + 1} up`"
                    @click="moveBullet(index, -1)"
                  >
                    <i class="pi pi-arrow-up" aria-hidden="true"></i>
                  </button>
                  <button
                    v-if="!readOnly"
                    type="button"
                    class="ops-icon-button"
                    :aria-label="`Remove item ${index + 1}`"
                    @click="removeBullet(index)"
                  >
                    <i class="pi pi-times" aria-hidden="true"></i>
                  </button>
                </li>
              </ol>
              <p v-else-if="!loading" class="settings-note">No items listed.</p>
              <p v-else class="settings-note"><SkeletonText width="12rem" /></p>
              <small v-if="err('included')" class="ops-field-error">{{ err('included') }}</small>
              <Button
                v-if="!readOnly && form.included.length < PRODUCT_LIMITS.included"
                type="button"
                class="settings-link ops-shop-add-bullet"
                text
                icon="pi pi-plus"
                label="Add an item"
                @click="addBullet"
              />
            </div>

            <label class="people-check">
              <input v-model="form.inStock" type="checkbox" />
              <span>
                <strong>In stock</strong>
                <small>Out of stock products stay visible but can’t be added to a cart.</small>
              </span>
            </label>
            <label class="people-check">
              <input v-model="form.isPublished" type="checkbox" />
              <span>
                <strong>Published</strong>
                <small>Shown on /shop. Needs a price above zero.</small>
              </span>
            </label>
            <small v-if="err('isPublished')" class="ops-field-error">{{
              err('isPublished')
            }}</small>
          </fieldset>

          <p v-if="formError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
          </p>
          <div v-if="!readOnly" class="ops-form-actions">
            <ActionButton
              kind="save"
              :label="isNew ? 'Create product' : 'Save changes'"
              :loading="saving"
              :disabled="loading"
            />
            <ActionButton kind="cancel" type="button" :disabled="saving" @click="resetForm" />
          </div>
        </form>

        <ProductImagesCard v-if="product" :product="product" :can-edit="canEdit" />
      </div>

      <aside v-if="!isNew" class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="ops-shop-status-title">
          <div class="ops-panel-head">
            <h2 id="ops-shop-status-title">Status</h2>
          </div>
          <dl class="ops-facts">
            <div>
              <dt>Shop</dt>
              <dd>
                <SkeletonText v-if="!product" width="5rem" />
                <template v-else>{{ product.isPublished ? 'Published' : 'Hidden' }}</template>
              </dd>
            </div>
            <div>
              <dt>Price</dt>
              <dd>
                <SkeletonText v-if="!product" width="3rem" />
                <template v-else>{{ formatMoney(product.price) }}</template>
              </dd>
            </div>
            <div>
              <dt>Gift bundle</dt>
              <dd>
                <SkeletonText v-if="!product" width="6rem" />
                <template v-else>{{
                  product.proMonths ? `${product.proMonths} months of Pro` : 'No'
                }}</template>
              </dd>
            </div>
            <div>
              <dt>Orders</dt>
              <dd>
                <SkeletonText v-if="!product" width="2rem" />
                <template v-else>{{ formatNumber(product.orderCount) }}</template>
              </dd>
            </div>
            <div>
              <dt>Last changed</dt>
              <dd>
                <SkeletonText v-if="!product" width="8rem" />
                <template v-else-if="product.updatedAt"
                  >{{ formatDateTime(product.updatedAt)
                  }}<template v-if="product.updatedBy">
                    by {{ product.updatedBy }}</template
                  ></template
                >
                <template v-else>—</template>
              </dd>
            </div>
          </dl>
          <div v-if="product && canEdit" class="ops-card-action-list">
            <Button
              class="kedak-action"
              :icon="product.isPublished ? 'pi pi-eye-slash' : 'pi pi-eye'"
              :label="product.isPublished ? 'Hide from the shop' : 'Publish'"
              :loading="update.isPending.value"
              @click="togglePublished"
            />
            <RouterLink
              v-if="product.isPublished"
              :to="{ name: 'shop-product', params: { slug: product.slug } }"
              class="text-link"
              target="_blank"
              >View on the shop</RouterLink
            >
            <ActionButton
              v-if="product.canDelete"
              kind="delete"
              label="Delete product"
              full
              class="person-danger-soft"
              @click="deleteOpen = true"
            />
          </div>
          <p v-if="toggleError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span>{{ toggleError }}</span>
          </p>
          <p v-if="product && canEdit && !product.canDelete" class="settings-note">
            Ordered before, so it can’t be deleted. Hide it instead.
          </p>
        </section>
      </aside>
    </div>

    <ConfirmTyped
      v-if="product"
      v-model:visible="deleteOpen"
      title="Delete this product?"
      :phrase="product.slug"
      action-label="Delete product"
      :loading="remove.isPending.value"
      :error="deleteError"
      @confirm="onDelete"
    >
      This removes {{ product.name }} and its photos from the shop. It can’t be undone.
    </ConfirmTyped>
  </main>
</template>
