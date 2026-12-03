<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import { confirmAction } from '../../../utils/format'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import GiftCodeRow from '../components/shop/GiftCodeRow.vue'
import GiftOffersCard from '../components/shop/GiftOffersCard.vue'
import GiftingSettingsCard from '../components/shop/GiftingSettingsCard.vue'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { giftingKeys, useVoidGiftCode } from '../queries/gifting'
import {
  findGiftCodes,
  type GiftCodeFilters,
  type GiftCodePage,
  type StaffGiftCode,
  type StaffGiftCodeStatus,
} from '../services/gifting'

/**
 * Gifting (/ops/shop/gifting): gift subscription offers (phase 4), the store's gifting settings, then every code
 * issued by paid gift-bundle orders, newest first. Status tabs and search (code, order, email)
 * live in the URL; one cursor page at a time. Admins void issued codes; ops staff read.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const queryText = (key: string) => {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

type Tab = StaffGiftCodeStatus | 'all'
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'issued', label: 'Issued' },
  { value: 'redeemed', label: 'Redeemed' },
  { value: 'void', label: 'Void' },
  { value: 'expired', label: 'Expired' },
]
const initialTab = queryText('status')
const tab = ref<Tab>(TABS.some((t) => t.value === initialTab) ? (initialTab as Tab) : 'all')
const { search, term, searching } = useDebouncedSearch(queryText('q'))

const filters = computed<GiftCodeFilters>(() => ({
  q: term.value || undefined,
  status: tab.value === 'all' ? undefined : tab.value,
}))
watch(filters, (f) => {
  const query: Record<string, string> = {}
  if (f.q) query.q = f.q
  if (f.status) query.status = f.status
  void router.replace({ query })
})

const list = usePagedQuery({
  queryKey: (f) => giftingKeys.codeList(f),
  filters,
  fetchPage: (query) => findGiftCodes(query),
})
const firstPage = computed(() => list.query.data.value?.pages[0] as GiftCodePage | undefined)
const canEdit = computed(() => firstPage.value?.canEdit === true)
const filtered = computed(() => Boolean(term.value) || tab.value !== 'all')
const loadError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'Gift codes couldn’t load.') : '',
)

const voider = useVoidGiftCode()
const voidError = ref('')
async function onVoid(code: StaffGiftCode) {
  voidError.value = ''
  const ok = confirmAction(
    `Void ${code.code}?\n\nIt can no longer be redeemed (order ${code.orderId}). This can’t be undone.`,
  )
  if (!ok) return
  try {
    await voider.mutateAsync(code.code)
    toast.add({ severity: 'success', summary: `${code.code} voided`, life: 2400 })
  } catch (error) {
    voidError.value = errorMessage(error, `${code.code} couldn’t be voided.`)
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-shop-gifting-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SHOP / GIFTING"
      title="Gifting."
      intro="Pro and Team gift subscriptions, the gift option at checkout and the gift codes. A code is issued for each gift subscription and each bundle unit once its order is paid."
    />

    <GiftOffersCard />

    <GiftingSettingsCard />

    <NoticePanel v-if="loadError" tone="warning" title="Gift codes couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <section v-else class="info-card ops-panel ops-queue" aria-labelledby="ops-gift-codes-title">
      <OpsListToolbar
        v-model:search="search"
        title="Gift codes"
        title-id="ops-gift-codes-title"
        placeholder="Code, order or email"
        search-label="Search gift codes"
        :searching="searching"
      />
      <p v-if="firstPage && !canEdit" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>You can view gift codes. Only an administrator can void them.</span>
      </p>

      <div class="ops-tabs ops-shop-tabs" role="tablist" aria-label="Status">
        <button
          v-for="item in TABS"
          :key="item.value"
          type="button"
          role="tab"
          class="ops-tab"
          :class="{ 'is-active': tab === item.value }"
          :aria-selected="tab === item.value"
          @click="tab = item.value"
        >
          {{ item.label }}
        </button>
      </div>

      <p v-if="voidError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ voidError }}</span>
      </p>

      <div class="ops-gift-code-head" aria-hidden="true">
        <span>Code</span><span>Product</span><span>Status</span><span>Dates</span><span></span>
      </div>
      <ul class="ops-rows" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="6" label="Loading gift codes">
          <GiftCodeRow loading />
        </SkeletonRows>
        <template v-else>
          <GiftCodeRow
            v-for="row in list.items.value"
            :key="row.code"
            :code="row"
            :can-edit="canEdit"
            :voiding="voider.isPending.value && voider.variables.value === row.code"
            @void="onVoid"
          />
        </template>
      </ul>
      <EmptyState
        v-if="!list.pending.value && !list.items.value.length"
        icon="pi pi-gift"
        :title="filtered ? 'No gift codes match' : 'No gift codes yet'"
        :text="
          filtered
            ? 'Try another search or status.'
            : 'Codes appear here when a paid order includes a gift bundle.'
        "
      />
      <OpsPager
        v-if="list.items.value.length"
        :paging="list"
        label="Gift codes"
        scroll-to="ops-gift-codes-title"
      />
    </section>
  </main>
</template>
