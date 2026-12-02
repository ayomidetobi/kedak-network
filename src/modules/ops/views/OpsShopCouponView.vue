<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import MultiSelect from 'primevue/multiselect'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage, fieldError, NotFoundError, ServiceError } from '../../../services/errors'
import { formatDateTime, formatNumber } from '../../../utils/format'
import type { CouponKind } from '../../shop/types'
import ConfirmTyped from '../components/ConfirmTyped.vue'
import StatusBadge from '../components/StatusBadge.vue'
import CouponRedemptionsCard from '../components/shop/CouponRedemptionsCard.vue'
import {
  couponDatesLabel,
  couponScopeLabel,
  couponValueLabel,
} from '../components/shop/couponDisplay'
import { parseMoneyInput } from '../format'
import {
  useCouponMeta,
  useCreateCoupon,
  useDeleteCoupon,
  useStaffCoupon,
  useUpdateCoupon,
} from '../queries/coupons'
import { useStaffProducts } from '../queries/shop'
import {
  COUPON_CODE_RE,
  COUPON_LIMITS,
  generateCouponCode,
  type CouponInput,
} from '../services/coupons'

/**
 * One coupon (/ops/shop/coupons/:code) or a new one (/ops/shop/coupons/new): code (with
 * Generate), percent or fixed amount, minimum, dates, total limit, once per customer, products,
 * active and an internal note; then its redemptions. Code and kind lock after the first use.
 * Delete only while never used (type-to-confirm), otherwise Disable. Admins edit; ops read.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()

const isNew = computed(() => route.name === 'ops-shop-coupon-new')
const code = computed(() => (isNew.value ? null : String(route.params.code ?? '')))
const meta = useCouponMeta()
const query = useStaffCoupon(code)
const coupon = computed(() => (isNew.value ? null : (query.data.value ?? null)))
const loading = computed(() => !isNew.value && query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.error.value && !notFound.value
    ? errorMessage(query.error.value, 'The coupon couldn’t load.')
    : '',
)
const currency = computed(() => meta.data.value?.currency ?? 'USD') // store default until the API answers
const canEdit = computed(() =>
  isNew.value ? meta.data.value?.canEdit === true : coupon.value?.canEdit === true,
)
const readOnly = computed(() => !canEdit.value)
const used = computed(() => (coupon.value?.uses ?? 0) > 0)

const products = useStaffProducts()
const productOptions = computed(() =>
  (products.data.value?.data ?? []).map((product) => ({
    value: product.slug,
    label: product.name,
  })),
)

// --- Form ---------------------------------------------------------------------------------------

interface FormState {
  code: string
  description: string
  kind: CouponKind
  percent: string
  amount: string
  minimum: string
  startsAt: string
  endsAt: string
  maxRedemptions: string
  oncePerCustomer: boolean
  productSlugs: string[]
  isActive: boolean
}
const blank = (): FormState => ({
  code: '',
  description: '',
  kind: 'percent',
  percent: '',
  amount: '',
  minimum: '',
  startsAt: '',
  endsAt: '',
  maxRedemptions: '',
  oncePerCustomer: false,
  productSlugs: [],
  isActive: true,
})
const form = reactive<FormState>(blank())

/** ISO -> the value of a datetime-local input (local time). */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}
function fromLocalInput(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
const majorUnits = (minor: number | null) => (minor === null ? '' : (minor / 100).toFixed(2))

function fill() {
  const c = coupon.value
  if (!c) return
  Object.assign(form, {
    code: c.code,
    description: c.description ?? '',
    kind: c.kind,
    percent: c.percentOff ? String(c.percentOff) : '',
    amount: majorUnits(c.amountOff),
    minimum: majorUnits(c.minSubtotalAmount),
    startsAt: toLocalInput(c.startsAt),
    endsAt: toLocalInput(c.endsAt),
    maxRedemptions: c.maxRedemptions ? String(c.maxRedemptions) : '',
    oncePerCustomer: c.oncePerCustomer,
    productSlugs: [...c.productSlugs],
    isActive: c.isActive,
  } satisfies FormState)
}
const dirty = ref(false)
watch(
  coupon,
  (value, old) => {
    if (value && (!old || old.code !== value.code || !dirty.value)) fill()
  },
  { immediate: true },
)

const localErrors = ref<Record<string, string>>({})
function validate(): Record<string, string> {
  const errors: Record<string, string> = {}
  const codeValue = form.code.trim().toUpperCase()
  if (!COUPON_CODE_RE.test(codeValue))
    errors.code = '3 to 32 letters, numbers or hyphens (e.g. WELCOME-10).'
  if (form.kind === 'percent') {
    const percent = Number(form.percent.trim())
    if (!/^\d+$/.test(form.percent.trim()) || percent < 1 || percent > 100)
      errors.percentOff = 'A whole number from 1 to 100.'
  } else {
    const amount = parseMoneyInput(form.amount)
    if (amount === null || amount < 1 || amount > COUPON_LIMITS.amountMax)
      errors.amountOff = 'Enter an amount, e.g. 5.00.'
  }
  if (form.minimum.trim() && parseMoneyInput(form.minimum) === null)
    errors.minSubtotalAmount = 'Enter an amount, e.g. 50.00, or leave it empty.'
  const starts = fromLocalInput(form.startsAt)
  const ends = fromLocalInput(form.endsAt)
  if (starts && ends && ends <= starts) errors.endsAt = 'The end must be after the start.'
  if (form.maxRedemptions.trim()) {
    const max = Number(form.maxRedemptions.trim())
    if (!/^\d+$/.test(form.maxRedemptions.trim()) || max < 1)
      errors.maxRedemptions = 'A whole number, 1 or more, or leave it empty.'
  }
  if (form.description.trim().length > COUPON_LIMITS.description)
    errors.description = `Up to ${COUPON_LIMITS.description} characters.`
  return errors
}

function input(): CouponInput {
  const percent = form.kind === 'percent'
  return {
    code: form.code.trim().toUpperCase(),
    description: form.description.trim(),
    kind: form.kind,
    percentOff: percent ? Number(form.percent.trim()) : null,
    amountOff: percent ? null : parseMoneyInput(form.amount),
    minSubtotalAmount: form.minimum.trim() ? parseMoneyInput(form.minimum) : null,
    startsAt: fromLocalInput(form.startsAt),
    endsAt: fromLocalInput(form.endsAt),
    maxRedemptions: form.maxRedemptions.trim() ? Number(form.maxRedemptions.trim()) : null,
    oncePerCustomer: form.oncePerCustomer,
    productSlugs: [...form.productSlugs],
    isActive: form.isActive,
  }
}

const create = useCreateCoupon()
const update = useUpdateCoupon()
const saving = computed(() => create.isPending.value || (update.isPending.value && !toggling.value))
const saveError = computed(() => create.error.value ?? update.error.value)
const err = (field: string) => {
  if (localErrors.value[field]) return localErrors.value[field]
  if (
    field === 'code' &&
    saveError.value instanceof ServiceError &&
    saveError.value.code === 'coupon_exists'
  )
    return 'A coupon with this code already exists.'
  return fieldError(saveError.value, field)
}
const formError = ref('')

function setKind(kind: CouponKind) {
  if (readOnly.value || (used.value && !isNew.value)) return
  form.kind = kind
  dirty.value = true
}
function generate() {
  form.code = generateCouponCode()
  dirty.value = true
}

async function save() {
  formError.value = ''
  create.reset()
  update.reset()
  localErrors.value = validate()
  if (Object.keys(localErrors.value).length) {
    formError.value = 'Check the highlighted fields.'
    return
  }
  try {
    if (isNew.value) {
      const created = await create.mutateAsync(input())
      dirty.value = false
      toast.add({ severity: 'success', summary: `Coupon ${created.code} created`, life: 2400 })
      void router.replace({ name: 'ops-shop-coupon', params: { code: created.code } })
    } else if (coupon.value) {
      const changes: Partial<CouponInput> = input()
      // Code and kind lock after the first use: only send them when they change.
      if (changes.code === coupon.value.code) delete changes.code
      if (changes.kind === coupon.value.kind) delete changes.kind
      const saved = await update.mutateAsync({ code: coupon.value.code, changes })
      dirty.value = false
      toast.add({ severity: 'success', summary: 'Changes saved', life: 2400 })
      if (saved.code !== code.value)
        void router.replace({ name: 'ops-shop-coupon', params: { code: saved.code } })
    }
  } catch (cause) {
    formError.value = errorMessage(cause, 'The coupon couldn’t be saved.')
  }
}

function resetForm() {
  localErrors.value = {}
  formError.value = ''
  create.reset()
  update.reset()
  dirty.value = false
  if (isNew.value) void router.push({ name: 'ops-shop-coupons' })
  else fill()
}

// --- Disable / enable and delete ----------------------------------------------------------------

const toggleError = ref('')
const toggling = ref(false)
async function toggleActive() {
  const c = coupon.value
  if (!c) return
  toggleError.value = ''
  const next = !c.isActive
  if (!next && !window.confirm(`Disable ${c.code}? Customers won’t be able to use it.`)) return
  toggling.value = true
  try {
    await update.mutateAsync({ code: c.code, changes: { isActive: next } })
    form.isActive = next
    toast.add({
      severity: 'success',
      summary: next ? `${c.code} enabled` : `${c.code} disabled`,
      life: 2400,
    })
  } catch (cause) {
    toggleError.value = errorMessage(cause, 'That couldn’t be changed.')
  } finally {
    toggling.value = false
  }
}

const deleteOpen = ref(false)
const remove = useDeleteCoupon()
const deleteError = computed(() =>
  remove.error.value ? errorMessage(remove.error.value, 'The coupon couldn’t be deleted.') : '',
)
async function onDelete() {
  if (!coupon.value) return
  try {
    await remove.mutateAsync(coupon.value.code)
    deleteOpen.value = false
    toast.add({ severity: 'success', summary: 'Coupon deleted', life: 2400 })
    void router.push({ name: 'ops-shop-coupons' })
  } catch {
    // shown in the dialog
  }
}
watch(deleteOpen, (open) => {
  if (open) remove.reset()
})

const title = computed(() => {
  if (isNew.value) return 'New coupon.'
  if (coupon.value) return `${coupon.value.code}.`
  return loading.value ? 'Coupon.' : 'Coupon not found.'
})
const lockedNote = computed(() =>
  !isNew.value && used.value && !readOnly.value
    ? 'Used by an order, so the code and type can’t change.'
    : '',
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-shop-coupon-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SHOP / COUPONS"
      :title="title"
      :intro="
        isNew
          ? 'A discount code for the shop. It applies to product subtotals, never to delivery.'
          : 'A discount code for the Kedak shop.'
      "
    >
      <template #below>
        <TextLink :to="{ name: 'ops-shop-coupons' }" direction="back">All coupons</TextLink>
      </template>
    </PageHeader>

    <NoticePanel v-if="notFound" tone="warning" title="That coupon no longer exists">
      <p>It may have been deleted or renamed.</p>
    </NoticePanel>
    <NoticePanel v-else-if="loadError" tone="warning" title="The coupon couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>
    <NoticePanel
      v-else-if="isNew && meta.data.value && !canEdit"
      tone="info"
      title="Only an administrator can create coupons"
    >
      <p>You can view the existing coupons.</p>
    </NoticePanel>

    <div v-else class="order-layout">
      <div class="order-primary">
        <p v-if="!isNew && coupon && readOnly" class="settings-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span>You can view this coupon. Only an administrator can change it.</span>
        </p>
        <form
          class="info-card ops-panel ops-form ops-shop-form"
          novalidate
          :aria-busy="loading || undefined"
          @submit.prevent="save"
          @input="dirty = true"
        >
          <h2>Coupon</h2>
          <fieldset :disabled="readOnly || loading" class="ops-shop-fieldset">
            <div class="ops-shop-grid">
              <div class="people-field ops-shop-wide">
                <div class="ops-coupon-code-field">
                  <FloatLabel class="checkout-float-label" variant="in">
                    <InputText
                      id="coupon-code"
                      v-model="form.code"
                      :maxlength="COUPON_LIMITS.codeMax"
                      autocomplete="off"
                      spellcheck="false"
                      class="ops-coupon-code-input"
                      :disabled="readOnly || loading || (used && !isNew)"
                      :invalid="Boolean(err('code'))"
                      @blur="form.code = form.code.trim().toUpperCase()"
                    />
                    <label for="coupon-code">Code (what customers type)</label>
                  </FloatLabel>
                  <Button
                    v-if="!readOnly && (isNew || !used)"
                    type="button"
                    class="kedak-outline-action"
                    severity="secondary"
                    outlined
                    icon="pi pi-sync"
                    label="Generate"
                    @click="generate"
                  />
                </div>
                <small v-if="err('code')" class="ops-field-error">{{ err('code') }}</small>
                <small v-else-if="lockedNote" class="ops-coupon-hint">{{ lockedNote }}</small>
              </div>

              <div class="people-field ops-shop-wide">
                <span id="coupon-kind-label" class="people-label">Discount type</span>
                <div class="ops-coupon-kind" role="radiogroup" aria-labelledby="coupon-kind-label">
                  <button
                    v-for="option in [
                      { value: 'percent', label: 'Percent off', icon: 'pi pi-percentage' },
                      { value: 'fixed', label: 'Fixed amount', icon: 'pi pi-wallet' },
                    ] as const"
                    :key="option.value"
                    type="button"
                    role="radio"
                    class="ops-coupon-kind-option"
                    :class="{ 'is-active': form.kind === option.value }"
                    :aria-checked="form.kind === option.value"
                    :disabled="readOnly || loading || (used && !isNew)"
                    @click="setKind(option.value)"
                  >
                    <i :class="option.icon" aria-hidden="true"></i>{{ option.label }}
                  </button>
                </div>
                <small v-if="err('kind')" class="ops-field-error">{{ err('kind') }}</small>
              </div>

              <div v-if="form.kind === 'percent'" class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="coupon-percent"
                    v-model="form.percent"
                    inputmode="numeric"
                    :invalid="Boolean(err('percentOff'))"
                  />
                  <label for="coupon-percent">Percent off (1–100)</label>
                </FloatLabel>
                <small v-if="err('percentOff')" class="ops-field-error">{{
                  err('percentOff')
                }}</small>
              </div>
              <div v-else class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="coupon-amount"
                    v-model="form.amount"
                    inputmode="decimal"
                    :invalid="Boolean(err('amountOff'))"
                  />
                  <label for="coupon-amount">Amount off ({{ currency }})</label>
                </FloatLabel>
                <small v-if="err('amountOff')" class="ops-field-error">{{
                  err('amountOff')
                }}</small>
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="coupon-minimum"
                    v-model="form.minimum"
                    inputmode="decimal"
                    :invalid="Boolean(err('minSubtotalAmount'))"
                  />
                  <label for="coupon-minimum">Minimum subtotal ({{ currency }}, optional)</label>
                </FloatLabel>
                <small v-if="err('minSubtotalAmount')" class="ops-field-error">{{
                  err('minSubtotalAmount')
                }}</small>
              </div>

              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="coupon-starts"
                    v-model="form.startsAt"
                    type="datetime-local"
                    class="p-filled"
                    :invalid="Boolean(err('startsAt'))"
                  />
                  <label for="coupon-starts">Starts (optional)</label>
                </FloatLabel>
                <small v-if="err('startsAt')" class="ops-field-error">{{ err('startsAt') }}</small>
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="coupon-ends"
                    v-model="form.endsAt"
                    type="datetime-local"
                    class="p-filled"
                    :invalid="Boolean(err('endsAt'))"
                  />
                  <label for="coupon-ends">Ends (optional)</label>
                </FloatLabel>
                <small v-if="err('endsAt')" class="ops-field-error">{{ err('endsAt') }}</small>
              </div>

              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="coupon-max"
                    v-model="form.maxRedemptions"
                    inputmode="numeric"
                    :invalid="Boolean(err('maxRedemptions'))"
                  />
                  <label for="coupon-max">Total uses (empty = no limit)</label>
                </FloatLabel>
                <small v-if="err('maxRedemptions')" class="ops-field-error">{{
                  err('maxRedemptions')
                }}</small>
              </div>
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <MultiSelect
                    v-model="form.productSlugs"
                    input-id="coupon-products"
                    :options="productOptions"
                    option-label="label"
                    option-value="value"
                    display="chip"
                    filter
                    :loading="products.isPending.value"
                    :max-selected-labels="3"
                    class="kedak-select kedak-multiselect"
                    :disabled="readOnly || loading"
                    :invalid="Boolean(err('productSlugs'))"
                    @change="dirty = true"
                  />
                  <label for="coupon-products">Products (empty = all)</label>
                </FloatLabel>
                <small v-if="err('productSlugs')" class="ops-field-error">{{
                  err('productSlugs')
                }}</small>
              </div>

              <div class="people-field ops-shop-wide">
                <FloatLabel class="checkout-float-label" variant="in">
                  <Textarea
                    id="coupon-note"
                    v-model="form.description"
                    rows="2"
                    auto-resize
                    :maxlength="COUPON_LIMITS.description"
                    :invalid="Boolean(err('description'))"
                  />
                  <label for="coupon-note">Internal note (never shown to customers)</label>
                </FloatLabel>
                <small v-if="err('description')" class="ops-field-error">{{
                  err('description')
                }}</small>
              </div>
            </div>

            <label class="people-check">
              <input v-model="form.oncePerCustomer" type="checkbox" />
              <span>
                <strong>Once per customer</strong>
                <small>Each email address can use it on one order.</small>
              </span>
            </label>
            <label class="people-check">
              <input v-model="form.isActive" type="checkbox" />
              <span>
                <strong>Active</strong>
                <small>Customers can use it between its dates. Untick to switch it off.</small>
              </span>
            </label>
          </fieldset>

          <p v-if="formError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
          </p>
          <div v-if="!readOnly" class="ops-form-actions">
            <ActionButton
              kind="save"
              :label="isNew ? 'Create coupon' : 'Save changes'"
              :loading="saving"
              :disabled="loading"
            />
            <ActionButton kind="cancel" type="button" :disabled="saving" @click="resetForm" />
          </div>
        </form>

        <CouponRedemptionsCard v-if="coupon" :code="coupon.code" />
      </div>

      <aside v-if="!isNew" class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="ops-coupon-status-title">
          <div class="ops-panel-head">
            <h2 id="ops-coupon-status-title">Status</h2>
          </div>
          <dl class="ops-facts">
            <div>
              <dt>Status</dt>
              <dd><StatusBadge kind="coupon" :status="coupon?.status" :loading="!coupon" /></dd>
            </div>
            <div>
              <dt>Discount</dt>
              <dd>
                <SkeletonText v-if="!coupon" width="4rem" />
                <template v-else>{{ couponValueLabel(coupon, currency) }}</template>
              </dd>
            </div>
            <div>
              <dt>Applies to</dt>
              <dd>
                <SkeletonText v-if="!coupon" width="7rem" />
                <template v-else>{{ couponScopeLabel(coupon, currency) }}</template>
              </dd>
            </div>
            <div>
              <dt>Dates</dt>
              <dd>
                <SkeletonText v-if="!coupon" width="7rem" />
                <template v-else>{{ couponDatesLabel(coupon) }}</template>
              </dd>
            </div>
            <div>
              <dt>Uses</dt>
              <dd>
                <SkeletonText v-if="!coupon" width="3rem" />
                <template v-else
                  >{{ formatNumber(coupon.uses)
                  }}<template v-if="coupon.maxRedemptions">
                    of {{ formatNumber(coupon.maxRedemptions) }}</template
                  >
                  · {{ formatNumber(coupon.redeemed) }} paid</template
                >
              </dd>
            </div>
            <div>
              <dt>Last changed</dt>
              <dd>
                <SkeletonText v-if="!coupon" width="8rem" />
                <template v-else
                  >{{ formatDateTime(coupon.updatedAt ?? coupon.createdAt)
                  }}<template v-if="coupon.updatedBy">
                    by {{ coupon.updatedBy }}</template
                  ></template
                >
              </dd>
            </div>
          </dl>
          <div v-if="coupon && canEdit" class="ops-card-action-list">
            <Button
              class="kedak-action"
              :icon="coupon.isActive ? 'pi pi-ban' : 'pi pi-check'"
              :label="coupon.isActive ? 'Disable' : 'Enable'"
              :loading="toggling"
              @click="toggleActive"
            />
            <ActionButton
              v-if="coupon.canDelete"
              kind="delete"
              label="Delete coupon"
              full
              class="person-danger-soft"
              @click="deleteOpen = true"
            />
          </div>
          <p v-if="toggleError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span>{{ toggleError }}</span>
          </p>
          <p v-if="coupon && canEdit && !coupon.canDelete" class="settings-note">
            Used by an order, so it can’t be deleted. Disable it instead.
          </p>
        </section>
      </aside>
    </div>

    <ConfirmTyped
      v-if="coupon"
      v-model:visible="deleteOpen"
      title="Delete this coupon?"
      :phrase="coupon.code"
      action-label="Delete coupon"
      :loading="remove.isPending.value"
      :error="deleteError"
      @confirm="onDelete"
    >
      This removes {{ coupon.code }} for good. Customers who saved it will see it’s no longer valid.
    </ConfirmTyped>
  </main>
</template>
