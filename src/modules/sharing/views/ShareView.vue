<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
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
import UsernameEditor from '../components/UsernameEditor.vue'
import { useSelectedProfile } from '../composables/useSelectedProfile'
import { downloadName, withSource } from '../utils/links'
import { qrPng, qrSvg, type QrRenderStyle } from '../utils/qr'
import type { TentData } from '../utils/tent'

/** Share: QR code (customisable, downloadable), the profile link and its variants. */
const toast = useToast()
const { profiles, profileId, profile, isPending, error } = useSelectedProfile()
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
  foreground: qrForeground(style.value),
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
      }
    : null,
)
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE"
      title="QR code & link."
      intro="Let people open your profile with a scan or a link. Scans are counted as QR visits in your analytics."
    >
      <template #actions>
        <Button
          class="kedak-action"
          icon="pi pi-share-alt"
          label="Share profile"
          :disabled="!profile"
          @click="share"
        />
      </template>
    </PageHeader>

    <NoticePanel
      v-if="error"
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
                  <QrCustomizer v-model="style" :disabled="styleLoading" />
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
                    @click="style = { ...DEFAULT_QR_STYLE }"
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
