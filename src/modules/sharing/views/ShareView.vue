<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import { useQrStyle, useSaveQrStyle } from '../../../queries/sharing'
import { errorMessage } from '../../../services/errors'
import { DEFAULT_QR_STYLE, qrForeground, type QrStyle } from '../../../services/sharing'
import { copyText, downloadFile } from '../../../utils/clipboard'
import { profileUrl } from '../../../utils/format'
import LinkVariants from '../components/LinkVariants.vue'
import ProfilePicker from '../components/ProfilePicker.vue'
import QrCode from '../components/QrCode.vue'
import QrCustomizer from '../components/QrCustomizer.vue'
import FeatureGate from '../../../features/FeatureGate.vue'
import TableTent from '../components/TableTent.vue'
import CardScanner from '../../connections/components/CardScanner.vue'
import UsernameEditor from '../components/UsernameEditor.vue'
import { useBrandColour } from '../composables/useBrandColour'
import { useSelectedProfile } from '../composables/useSelectedProfile'
import { downloadName, withSource } from '../utils/links'
import { qrPng, qrSvg, type QrRenderStyle } from '../utils/qr'
import type { TentData } from '../utils/tent'

/**
 * Share: two views. "My code" (default): the QR code (customisable, downloadable), the profile
 * link and its variants. "Scan someone" (?view=scan): scan another person's card, badge or QR
 * code into a contact (CardScanner, shared with contacts/scan).
 */
const toast = useToast()
const route = useRoute()
const router = useRouter()
type ShareMode = 'code' | 'scan'
const view = computed<ShareMode>(() => (route.query.view === 'scan' ? 'scan' : 'code'))
const views: { value: ShareMode; label: string; icon: string }[] = [
  { value: 'code', label: 'My code', icon: 'pi pi-qrcode' },
  { value: 'scan', label: 'Scan someone', icon: 'pi pi-camera' },
]
function setView(next: ShareMode) {
  void router.replace({ query: { ...route.query, view: next === 'scan' ? 'scan' : undefined } })
}
const { profiles, profileId, profile, isPending, error } = useSelectedProfile()
const { branded, brand, scannable } = useBrandColour(profile)
// The colour "Brand colour" draws in: only while branding is allowed and it scans on white.
const qrBrand = computed(() => (branded.value && scannable.value ? brand.value : null))
const resetStyle = computed<QrStyle>(() => ({
  ...DEFAULT_QR_STYLE,
  foreground: branded.value ? 'brand' : 'ink',
}))
const qrQuery = useQrStyle(profileId)
const saveStyle = useSaveQrStyle()

const style = ref<QrStyle>({ ...DEFAULT_QR_STYLE })
const styleLoading = computed(() => isPending.value || qrQuery.isPending.value)

// Load the saved style for the selected profile; edits save automatically (debounced).
let loadedFor = ''
watch(
  () => [qrQuery.data.value, profileId.value] as const,
  ([saved, id]) => {
    if (saved && id && loadedFor !== id) {
      loadedFor = id
      style.value = { ...saved }
    }
  },
  { immediate: true },
)
watch(profileId, () => (loadedFor = ''))

let saveTimer: ReturnType<typeof setTimeout> | undefined
const saveError = ref('')
watch(
  style,
  (next) => {
    const id = profileId.value
    if (!id || loadedFor !== id) return
    const saved = qrQuery.data.value
    if (saved && JSON.stringify(saved) === JSON.stringify(next)) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(async () => {
      try {
        await saveStyle.mutateAsync({ profileId: id, style: next })
        saveError.value = ''
      } catch (err) {
        saveError.value = errorMessage(err)
      }
    }, 500)
  },
  { deep: true },
)
onBeforeUnmount(() => clearTimeout(saveTimer))

const url = computed(() => (profile.value ? profileUrl(profile.value.slug) : ''))
const qrValue = computed(() => (url.value ? withSource(url.value, 'qr') : ''))
const renderStyle = computed<QrRenderStyle>(() => ({
  foreground: qrForeground(style.value, qrBrand.value),
  background: style.value.background === 'white' ? '#ffffff' : null,
  errorCorrection: style.value.showMark ? 'H' : style.value.errorCorrection,
  mark: style.value.showMark,
}))

const slug = computed(() => profile.value?.slug ?? 'profile')

function downloadPng() {
  try {
    downloadFile(
      downloadName('kedak-qr', slug.value, 'png'),
      qrPng(qrValue.value, renderStyle.value, style.value.size),
    )
    toast.add({ severity: 'success', summary: 'PNG downloaded', life: 2400 })
  } catch (err) {
    toast.add({
      severity: 'error',
      summary: 'Couldn’t create the PNG',
      detail: errorMessage(err),
      life: 4000,
    })
  }
}

function downloadSvg() {
  downloadFile(
    downloadName('kedak-qr', slug.value, 'svg'),
    qrSvg(qrValue.value, renderStyle.value, 1024),
    'image/svg+xml',
  )
  toast.add({ severity: 'success', summary: 'SVG downloaded', life: 2400 })
}

const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
async function share() {
  if (!profile.value) return
  const link = withSource(url.value, 'link')
  if (canShare) {
    try {
      await navigator.share({ title: `${profile.value.fullName} on Kedak`, url: link })
      return
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    }
  }
  await copyText(link)
  toast.add({
    severity: 'success',
    summary: 'Link copied',
    detail: 'Paste it anywhere to share.',
    life: 2400,
  })
}

const tentData = computed<TentData | null>(() =>
  profile.value
    ? {
        fullName: profile.value.fullName,
        role: [profile.value.jobTitle, profile.value.company].filter(Boolean).join(' · '),
        displayUrl: `${window.location.host}/@${profile.value.slug}`,
        qrValue: qrValue.value,
        qrStyle: { ...renderStyle.value, background: '#ffffff' },
        accent: brand.value,
      }
    : null,
)
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE"
      title="QR code & link."
      :intro="
        view === 'scan'
          ? 'Scan someone’s business card, badge or QR code and save them as a contact.'
          : 'Let people open your profile with a scan or a link. Scans are counted as QR visits in your analytics.'
      "
    >
      <template v-if="view === 'code'" #actions>
        <Button
          class="kedak-action"
          icon="pi pi-share-alt"
          label="Share profile"
          :disabled="!profile"
          @click="share"
        />
      </template>
    </PageHeader>

    <div class="ops-tabs sharing-view-tabs" role="tablist" aria-label="QR code">
      <button
        v-for="item in views"
        :key="item.value"
        type="button"
        role="tab"
        class="ops-tab"
        :class="{ 'is-active': view === item.value }"
        :aria-selected="view === item.value"
        @click="setView(item.value)"
      >
        <i :class="item.icon" aria-hidden="true"></i> {{ item.label }}
      </button>
    </div>

    <CardScanner v-if="view === 'scan'" />

    <NoticePanel
      v-else-if="error"
      title="Your profiles couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(error) }}
    </NoticePanel>

    <section v-else-if="!isPending && !profiles.length" class="info-card ops-panel">
      <h2>No profile yet</h2>
      <EmptyState
        icon="pi pi-id-card"
        title="Create a profile to share"
        text="Your QR code and link point to one of your profiles."
      >
        <TextLink :to="{ name: 'profiles' }">Go to my profiles</TextLink>
      </EmptyState>
    </section>

    <template v-else>
      <div class="sharing-toolbar">
        <ProfilePicker v-model="profileId" :profiles="profiles" :loading="isPending" />
      </div>

      <div class="order-layout sharing-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="qr-title">
            <div class="connect-card-head">
              <h2 id="qr-title">Your QR code</h2>
              <span v-if="saveStyle.isPending.value" class="settings-badge">Saving…</span>
              <span v-else-if="!styleLoading" class="settings-badge is-ok"
                ><i class="pi pi-check" aria-hidden="true"></i> Style saved</span
              >
            </div>
            <div class="sharing-qr-layout">
              <div class="sharing-qr-preview">
                <QrCode
                  :value="qrValue"
                  :qr-style="renderStyle"
                  :loading="styleLoading"
                  :alt="profile ? `QR code for /@${profile.slug}` : 'QR code'"
                />
                <p class="sharing-qr-caption">
                  Opens <code>{{ profile ? `/@${profile.slug}?src=qr` : '…' }}</code>
                </p>
                <div class="sharing-qr-actions">
                  <Button
                    class="kedak-action"
                    icon="pi pi-download"
                    label="Download PNG"
                    :disabled="styleLoading || !qrValue"
                    @click="downloadPng"
                  />
                  <button
                    type="button"
                    class="text-link text-link--forward sharing-text-button"
                    :disabled="styleLoading || !qrValue"
                    @click="downloadSvg"
                  >
                    <span class="text-link-label">Download SVG</span>
                    <svg
                      class="text-link-arrow"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </button>
                </div>
              </div>
              <div class="sharing-qr-options">
                <FeatureGate feature="sharing.qr-styling" mode="inline">
                  <QrCustomizer
                    v-model="style"
                    :disabled="styleLoading"
                    :brand="branded ? brand : null"
                    :brand-scannable="scannable"
                  />
                </FeatureGate>
                <p v-if="saveError" class="upload-error">
                  <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ saveError }}
                </p>
                <div class="person-action-row">
                  <ActionButton
                    kind="cancel"
                    icon="pi pi-refresh"
                    label="Reset style"
                    compact
                    :disabled="styleLoading"
                    @click="style = { ...resetStyle }"
                  />
                </div>
              </div>
            </div>
          </section>

          <section class="info-card ops-panel" aria-labelledby="variants-title">
            <h2 id="variants-title">Link variants</h2>
            <p class="settings-note sharing-note-flush">
              <i class="pi pi-chart-bar" aria-hidden="true"></i>
              <span
                >Same profile, different <code>?src=</code> tag, so analytics can tell where visits
                come from.</span
              >
            </p>
            <LinkVariants :profile-url="url" :loading="isPending" />
          </section>
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel" aria-labelledby="link-title">
            <h2 id="link-title">Profile link</h2>
            <UsernameEditor :profile="profile" :loading="isPending" />
          </section>

          <section class="info-card ops-panel" aria-labelledby="tent-title">
            <h2 id="tent-title">Table card</h2>
            <TableTent
              :data="tentData"
              :loading="styleLoading"
              :filename="downloadName('kedak-table-card', slug, 'png')"
            />
          </section>

          <section class="info-card ops-panel" aria-labelledby="more-title">
            <h2 id="more-title">More ways to share</h2>
            <ul class="sharing-more">
              <li>
                <TextLink :to="{ name: 'wallet', query: $route.query }">Wallet pass</TextLink>
              </li>
              <li><TextLink :to="{ name: 'nfc-cards' }">Smart NFC cards</TextLink></li>
              <li>
                <TextLink :to="{ name: 'email-signature', query: $route.query }"
                  >Email signature</TextLink
                >
              </li>
              <li>
                <TextLink :to="{ name: 'backgrounds', query: $route.query }"
                  >Virtual backgrounds</TextLink
                >
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
