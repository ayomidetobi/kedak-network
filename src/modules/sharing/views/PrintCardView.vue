<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import type { MenuItem } from 'primevue/menuitem'
import Skeleton from 'primevue/skeleton'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import { useDemoMode } from '../../../composables/useDemoMode'
import { planByKey } from '../../../features/plans'
import { useFeatures } from '../../../features/useFeatures'
import {
  usePrintCard,
  useRecordPrintCardDownload,
  useSavePrintCard,
} from '../../../queries/printCard'
import { errorMessage } from '../../../services/errors'
import { problemFrom } from '../../../services/http'
import { uploadCardBackground, type PrintCardFormat } from '../../../services/printCard'
import { downloadFile } from '../../../utils/clipboard'
import { confirmAction, profileUrl } from '../../../utils/format'
import BackgroundPanel from '../components/printCard/BackgroundPanel.vue'
import ColorsPanel from '../components/printCard/ColorsPanel.vue'
import EditPanel from '../components/printCard/EditPanel.vue'
import PrintCardCanvas from '../components/printCard/PrintCardCanvas.vue'
import PrintCardFab from '../components/printCard/PrintCardFab.vue'
import PrintCardSheet from '../components/printCard/PrintCardSheet.vue'
import TemplatesPanel from '../components/printCard/TemplatesPanel.vue'
import ProfilePicker from '../components/ProfilePicker.vue'
import { useBrandColour } from '../composables/useBrandColour'
import { useSelectedProfile } from '../composables/useSelectedProfile'
import { loadImage } from '../utils/backgrounds'
import { withSource } from '../utils/links'
import { luminance, qrContrast } from '../utils/printCard/color'
import {
  cloneDesign,
  normaliseDesign,
  toApiDesign,
  type CardProfileData,
  type CardSize,
  type FabAction,
  type PrintCardDesign,
  type SideKey,
} from '../utils/printCard/design'
import { buildPdf, canvasToPng, printFileName } from '../utils/printCard/export'
import {
  CARD_SIZES,
  CSS_PX_PER_MM,
  EXPORT_DPI,
  SAFE_MM,
  trimSize,
} from '../utils/printCard/geometry'
import { DesignHistory } from '../utils/printCard/history'
import {
  downloadLabel,
  isExhausted,
  limitNoticeFrom,
  limitNoticeFromQuota,
  resetDateLabel,
  type LimitNotice,
} from '../utils/printCard/quota'
import { renderSideCanvas, type CardAssets } from '../utils/printCard/render'
import { applyTemplate, defaultDesign } from '../utils/printCard/templates'

/**
 * Business card designer (Pro and Team). Both sides render live from the selected profile; the
 * design autosaves to the API (1 s debounce, retried) so it follows the user across devices.
 * Downloads are print-ready files generated here (PDF with bleed and crop marks, or 600 dpi
 * PNGs) after the API counts one download against the monthly allowance.
 *
 * Read-only demo: the visitor can try every design tool on a local, unsaved copy. Nothing is
 * ever saved or uploaded (no autosave is scheduled), and Download stays disabled because it
 * counts against the account's monthly allowance.
 */
const toast = useToast()
const features = useFeatures()
const { profiles, profileId, profile, isPending, error } = useSelectedProfile()
const recordQuery = usePrintCard(profileId)
const save = useSavePrintCard()
const recordDownload = useRecordPrintCardDownload()
const { isDemo, disabledTitle } = useDemoMode()

// --- Layout ----------------------------------------------------------------------------------
const desktopQuery = window.matchMedia('(min-width: 1100px)')
const desktop = ref(desktopQuery.matches)
const onMedia = (event: MediaQueryListEvent) => (desktop.value = event.matches)
desktopQuery.addEventListener('change', onMedia)

type Panel = 'templates' | 'colors' | 'edit' | 'upload'
const PANEL_TITLES: Record<Panel, string> = {
  templates: 'Templates',
  colors: 'Colors',
  edit: 'Edit',
  upload: 'Upload your own',
}
const sheet = ref<Panel | null>(null)
const dockTab = ref<Panel>('templates')
const fabOpen = ref(false)
const selectedSide = ref<SideKey>('front')

function openPanel(panel: FabAction) {
  fabOpen.value = false
  if (desktop.value) dockTab.value = panel
  else sheet.value = panel
}

// --- Working copy, history ----------------------------------------------------------------------
const { ready: brandReady, branded, brand } = useBrandColour(profile)
/** A fresh design: the default, with the brand colour as its accent on Pro and Team. */
function newDesign(): PrintCardDesign {
  const fresh = defaultDesign()
  if (branded.value) fresh.colors.accent = brand.value
  return fresh
}
const design = ref<PrintCardDesign>(defaultDesign())
const history = new DesignHistory<PrintCardDesign>(JSON.stringify(design.value))
const canUndo = ref(false)
const canRedo = ref(false)
const syncHistory = () => {
  canUndo.value = history.canUndo
  canRedo.value = history.canRedo
}

// Autosave state (declared before the loader below: cached data runs it during setup).
type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'blocked' | 'demo'
const saveState = ref<SaveState>('saved')
const saveError = ref('')
const RETRY_DELAYS = [2000, 5000, 15000]
let timer: ReturnType<typeof setTimeout> | undefined
let attempt = 0
let inFlight = false
let again = false

// The profile whose design is loaded (a ref so `ready` updates when it changes).
const loadedFor = ref('')
let lastSaved = ''
watch(
  () => [recordQuery.data.value, profileId.value, brandReady.value] as const,
  ([record, id, ready]) => {
    if (!record || !id || loadedFor.value === id || record.profileId !== id) return
    // A new design starts with the brand colour as its accent, so wait until the plan is known.
    if (!record.design && !ready) return
    flushSave()
    loadedFor.value = id
    const next = record.design ? normaliseDesign(record.design, defaultDesign()) : newDesign()
    design.value = next
    // A new design is not written until the first change.
    lastSaved = JSON.stringify(toApiDesign(next))
    saveState.value = isDemo.value ? 'demo' : 'saved'
    history.reset(next)
    syncHistory()
  },
  { immediate: true },
)

function update(mutate: (draft: PrintCardDesign) => void, group: string | null = null) {
  if (!loadedFor.value) return
  const next = cloneDesign(design.value)
  mutate(next)
  if (history.commit(next, group)) {
    design.value = next
    syncHistory()
  }
}

function undo() {
  const previous = history.undo()
  if (previous) design.value = previous
  syncHistory()
}

function redo() {
  const next = history.redo()
  if (next) design.value = next
  syncHistory()
}

function onKeydown(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return
  const target = event.target as HTMLElement | null
  // Text fields keep their own undo.
  if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
    return
  }
  const key = event.key.toLowerCase()
  if (key === 'z' && !event.shiftKey) {
    event.preventDefault()
    undo()
  } else if ((key === 'z' && event.shiftKey) || key === 'y') {
    event.preventDefault()
    redo()
  }
}

// --- Autosave ----------------------------------------------------------------------------------

const blockedReason = computed(() => {
  for (const key of ['front', 'back'] as const) {
    const result = qrContrast(design.value[key].qr)
    if (result.level === 'refuse') {
      return `QR colours on the ${key}: ${result.message}`
    }
  }
  return ''
})

function serialised() {
  return JSON.stringify(toApiDesign(design.value))
}

function schedule(delay = 1000) {
  if (!loadedFor.value) return
  clearTimeout(timer)
  if (isDemo.value) {
    saveState.value = 'demo' // local preview only, never saved
    return
  }
  if (serialised() === lastSaved) {
    if (!inFlight) saveState.value = 'saved'
    return
  }
  if (blockedReason.value) {
    saveState.value = 'blocked'
    return
  }
  saveState.value = 'pending'
  timer = setTimeout(runSave, delay)
}

async function runSave() {
  clearTimeout(timer)
  if (!loadedFor.value || isDemo.value) return
  if (inFlight) {
    again = true
    return
  }
  const id = loadedFor.value
  const payload = toApiDesign(design.value)
  const body = JSON.stringify(payload)
  if (body === lastSaved || blockedReason.value) return
  inFlight = true
  saveState.value = 'saving'
  try {
    await save.mutateAsync({ profileId: id, design: payload })
    attempt = 0
    saveError.value = ''
    if (loadedFor.value === id) lastSaved = body
    inFlight = false
    if (again || serialised() !== lastSaved) {
      again = false
      schedule(200)
    } else {
      saveState.value = 'saved'
    }
  } catch (err) {
    inFlight = false
    again = false
    const status = (problemFrom(err)?.status as number | undefined) ?? 0
    const retryable = !status || status >= 500 || status === 429
    if (retryable && attempt < RETRY_DELAYS.length) {
      timer = setTimeout(runSave, RETRY_DELAYS[attempt])
      attempt += 1
      saveState.value = 'pending'
    } else {
      attempt = 0
      saveState.value = 'error'
      saveError.value = errorMessage(err)
    }
  }
}

/** Saves now (leaving the page or switching profile). */
function flushSave() {
  if (timer && saveState.value === 'pending') void runSave()
}

watch(design, () => schedule(), { deep: true })
// Demo mode can be known only after the page loaded (/auth/me): drop any pending save.
watch(isDemo, (on) => {
  if (!on) return
  clearTimeout(timer)
  if (loadedFor.value) saveState.value = 'demo'
})

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (saveState.value === 'pending' || saveState.value === 'saving') {
    flushSave()
    event.preventDefault()
  }
}

onBeforeRouteLeave(() => flushSave())
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('beforeunload', onBeforeUnload)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('beforeunload', onBeforeUnload)
  desktopQuery.removeEventListener('change', onMedia)
  resizeObserver?.disconnect()
  flushSave()
})

const saveLabel = computed(() => {
  switch (saveState.value) {
    case 'pending':
    case 'saving':
      return 'Saving…'
    case 'error':
      return 'Not saved'
    case 'blocked':
      return 'Not saved: fix the QR colours'
    case 'demo':
      return 'Demo: changes aren’t saved'
    default:
      return 'Saved'
  }
})

// --- Profile data and images ----------------------------------------------------------------------
const data = computed<CardProfileData | null>(() => {
  const current = profile.value
  if (!current) return null
  return {
    fullName: current.fullName,
    jobTitle: current.jobTitle,
    company: current.company || current.companyProfile.name,
    phone: current.phone,
    email: current.email,
    website: current.website || current.companyProfile.website,
    location: current.location,
    logoUrl: current.branding.logoUrl ?? current.companyProfile.logoUrl ?? null,
    qrValue: withSource(profileUrl(current.slug), 'qr'),
  }
})

const logo = shallowRef<HTMLImageElement | null>(null)
const frontImage = shallowRef<HTMLImageElement | null>(null)
const backImage = shallowRef<HTMLImageElement | null>(null)
function track(source: () => string | null | undefined, target: typeof logo) {
  watch(
    source,
    async (url) => {
      const image = await loadImage(url ?? null)
      if (source() === url) target.value = image
    },
    { immediate: true },
  )
}
track(() => data.value?.logoUrl, logo)
track(() => design.value.front.image?.url, frontImage)
track(() => design.value.back.image?.url, backImage)
const assets = computed<CardAssets>(() => ({
  logo: logo.value,
  front: frontImage.value,
  back: backImage.value,
}))

const loading = computed(
  () => isPending.value || (Boolean(profileId.value) && recordQuery.isPending.value),
)
const ready = computed(() => !loading.value && Boolean(data.value) && Boolean(loadedFor.value))

// --- Stage size and zoom -------------------------------------------------------------------------
const stage = ref<HTMLElement | null>(null)
const stageWidth = ref(320)
let resizeObserver: ResizeObserver | undefined
onMounted(() => {
  if (!stage.value) return
  resizeObserver = new ResizeObserver(([entry]) => {
    if (entry) stageWidth.value = entry.contentRect.width
  })
  resizeObserver.observe(stage.value)
})

const trim = computed(() => trimSize(design.value.size))
const actualWidth = computed(() => trim.value.width * CSS_PX_PER_MM)
const fitWidth = computed(() => Math.max(200, Math.min(stageWidth.value - 8, 560)))
const zoom = ref<number | null>(null)
const displayWidth = computed(() =>
  zoom.value ? (actualWidth.value * zoom.value) / 100 : fitWidth.value,
)
const zoomPercent = computed(() => Math.round((displayWidth.value / actualWidth.value) * 100))
function zoomBy(step: number) {
  const next = Math.round((zoomPercent.value + step) / 10) * 10
  zoom.value = Math.min(300, Math.max(30, next))
}
const guideInset = computed(() => ({
  left: `${(SAFE_MM / trim.value.width) * 100}%`,
  right: `${(SAFE_MM / trim.value.width) * 100}%`,
  top: `${(SAFE_MM / trim.value.height) * 100}%`,
  bottom: `${(SAFE_MM / trim.value.height) * 100}%`,
}))

// --- "…" menu ---------------------------------------------------------------------------------
const moreMenu = ref<InstanceType<typeof Menu> | null>(null)
function setSize(size: CardSize) {
  update((draft) => (draft.size = size))
}
const moreItems = computed<MenuItem[]>(() => [
  {
    label: 'Card size',
    items: (['eu', 'us'] as const).map((size) => ({
      label: CARD_SIZES[size].label,
      icon: design.value.size === size ? 'pi pi-check' : 'pi pi-circle',
      command: () => setSize(size),
    })),
  },
  {
    label: 'View',
    items: [
      {
        label: design.value.showGuides ? 'Hide safe-area guides' : 'Show safe-area guides',
        icon: design.value.showGuides ? 'pi pi-eye-slash' : 'pi pi-eye',
        command: () => update((draft) => (draft.showGuides = !draft.showGuides)),
      },
    ],
  },
  {
    label: 'Design',
    items: [
      {
        label: 'Reset design',
        icon: 'pi pi-refresh',
        command: () => {
          if (
            confirmAction(
              'Reset this card to the default design? Your card text, images and colours go back to the defaults. You can undo this.',
            )
          ) {
            update((draft) => Object.assign(draft, newDesign()))
          }
        },
      },
    ],
  },
])

// --- Background upload -------------------------------------------------------------------------
const uploading = ref(false)
const uploadError = ref('')
async function onUpload(file: File) {
  if (isDemo.value) return
  uploadError.value = ''
  uploading.value = true
  const side = selectedSide.value
  try {
    const result = await uploadCardBackground(file)
    // Light text reads best on a darkened photo, dark text on a lightened one.
    const dark = luminance(design.value.colors.text) > 0.5
    update((draft) => {
      draft[side].image = {
        uploadId: result.id,
        url: result.url,
        fit: 'cover',
        position: 'center',
        overlay: dark ? 'darken' : 'lighten',
      }
    })
    toast.add({ severity: 'success', summary: 'Image added', life: 2400 })
  } catch (err) {
    uploadError.value = errorMessage(err)
  } finally {
    uploading.value = false
  }
}

// --- Download ----------------------------------------------------------------------------------
const quota = computed(() => recordQuery.data.value?.quota ?? null)
const limitNotice = ref<LimitNotice | null>(null)
const showLimit = computed(() => limitNotice.value ?? limitNoticeFromQuota(quota.value))
const upgradePlan = computed(() => {
  const plan = showLimit.value?.requiredPlan
  return plan && plan !== features.plan.value ? planByKey(plan) : null
})

const busy = ref<PrintCardFormat | null>(null)
const downloadMenu = ref<InstanceType<typeof Menu> | null>(null)
const downloadItems = computed<MenuItem[]>(() => [
  {
    label: 'PDF for print (front and back, crop marks)',
    icon: 'pi pi-file-pdf',
    command: () => void download('pdf'),
  },
  {
    label: 'PNG images (600 dpi, with bleed)',
    icon: 'pi pi-image',
    command: () => void download('png'),
  },
])

async function download(format: PrintCardFormat) {
  const current = profile.value
  const content = data.value
  if (!current || !content || busy.value || isDemo.value) return
  busy.value = format
  limitNotice.value = null
  const snapshot = cloneDesign(design.value)
  // Normally the files are drawn first and the download is counted just before saving, so a
  // drawing failure never costs an allowance. With none left, ask the server first (the month
  // may have rolled over) and skip the drawing when it says no.
  const serverFirst = isExhausted(quota.value)
  const consume = () =>
    recordDownload.mutateAsync({ profileId: current.id, format, size: snapshot.size })
  try {
    const counted = serverFirst ? await consume() : null
    if ('fonts' in document) await document.fonts.ready
    const render = (side: SideKey) =>
      renderSideCanvas({ design: snapshot, data: content, side, assets: assets.value }, EXPORT_DPI)
    const sides = { front: render('front'), back: render('back') }
    const result = counted ?? (await consume())
    if (format === 'pdf') {
      const pdf = await buildPdf(snapshot.size, sides, `${content.fullName || 'Business card'}`)
      downloadFile(printFileName(current.slug, snapshot.size, '', 'pdf'), pdf)
    } else {
      const [front, back] = await Promise.all([canvasToPng(sides.front), canvasToPng(sides.back)])
      downloadFile(printFileName(current.slug, snapshot.size, 'front', 'png'), front)
      setTimeout(
        () => downloadFile(printFileName(current.slug, snapshot.size, 'back', 'png'), back),
        400,
      )
    }
    const left = result?.remaining
    toast.add({
      severity: 'success',
      summary: format === 'pdf' ? 'PDF ready for print' : 'PNG images ready',
      detail:
        left === null || left === undefined
          ? undefined
          : `${left} download${left === 1 ? '' : 's'} left this month`,
      life: 2400,
    })
  } catch (err) {
    const notice = limitNoticeFrom(err)
    if (notice) {
      limitNotice.value = notice
    } else {
      toast.add({
        severity: 'error',
        summary: 'Couldn’t create the file',
        detail: errorMessage(err),
        life: 4000,
      })
    }
  } finally {
    busy.value = null
  }
}

function sideLabel(side: SideKey) {
  return side === 'front' ? 'Front' : 'Back'
}
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page print-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE / BUSINESS CARD"
      title="Business card designer."
      intro="Design a printed card from your profile and download a print-ready PDF with bleed and crop marks."
    >
      <template #actions>
        <Button
          class="kedak-action"
          icon="pi pi-download"
          :label="downloadLabel(quota)"
          :loading="busy !== null"
          :disabled="!ready || isDemo"
          :title="isDemo ? disabledTitle : undefined"
          aria-haspopup="true"
          aria-controls="print-download-menu"
          @click="downloadMenu?.toggle($event)"
        />
        <Menu
          id="print-download-menu"
          ref="downloadMenu"
          :model="downloadItems"
          popup
          class="profiles-menu print-menu"
        />
      </template>
    </PageHeader>

    <NoticePanel
      v-if="error || recordQuery.error.value"
      title="The designer couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(error || recordQuery.error.value) }}
    </NoticePanel>

    <NoticePanel
      v-else-if="!isPending && !profiles.length"
      title="Create a profile first."
      icon="pi pi-id-card"
    >
      Your card is made from one of your profiles.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'profiles' }"
          class="kedak-action"
          label="My profiles"
        />
      </template>
    </NoticePanel>

    <template v-else>
      <NoticePanel
        v-if="showLimit && quota"
        :title="`You’ve used this month’s ${showLimit.limit} downloads.`"
        tone="warning"
        icon="pi pi-lock"
      >
        Your plan includes {{ showLimit.limit }} print-ready downloads a month. More on
        {{ resetDateLabel(quota) }}. Your design stays saved.
        <template v-if="upgradePlan" #actions>
          <Button
            as="router-link"
            :to="{ name: 'plans', query: { feature: 'sharing.print-card' } }"
            class="kedak-action"
            :label="`Upgrade to ${upgradePlan.name}`"
          />
          <TextLink :to="{ name: 'plans' }">Compare plans</TextLink>
        </template>
      </NoticePanel>

      <div class="sharing-toolbar">
        <ProfilePicker
          v-model="profileId"
          :profiles="profiles"
          :loading="isPending"
          label="Card details from"
          input-id="print-profile"
        />
      </div>

      <div class="print-layout" :class="{ 'is-desktop': desktop }">
        <section class="print-editor" aria-label="Card editor">
          <div class="print-toolbar" role="toolbar" aria-label="Card tools">
            <div class="ops-tabs print-side-tabs" role="radiogroup" aria-label="Side">
              <button
                v-for="side in ['front', 'back'] as const"
                :key="side"
                type="button"
                role="radio"
                class="ops-tab"
                :class="{ 'is-active': selectedSide === side }"
                :aria-checked="selectedSide === side"
                @click="selectedSide = side"
              >
                {{ sideLabel(side) }}
              </button>
            </div>
            <div class="print-toolbar-group">
              <button
                type="button"
                class="print-icon-button"
                :disabled="!canUndo"
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
                aria-keyshortcuts="Control+Z Meta+Z"
                @click="undo"
              >
                <i class="pi pi-undo" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                class="print-icon-button"
                :disabled="!canRedo"
                aria-label="Redo"
                title="Redo (Shift+Ctrl+Z)"
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
                @click="redo"
              >
                <i class="pi pi-refresh print-redo-icon" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                class="print-icon-button"
                aria-label="More options"
                aria-haspopup="true"
                aria-controls="print-more-menu"
                :disabled="!ready"
                @click="moreMenu?.toggle($event)"
              >
                <i class="pi pi-ellipsis-h" aria-hidden="true"></i>
              </button>
              <Menu
                id="print-more-menu"
                ref="moreMenu"
                :model="moreItems"
                popup
                class="profiles-menu print-menu"
              />
            </div>
            <div class="print-zoom" role="group" aria-label="Zoom">
              <button
                type="button"
                class="print-icon-button"
                aria-label="Zoom out"
                :disabled="zoomPercent <= 30"
                @click="zoomBy(-10)"
              >
                <i class="pi pi-minus" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                class="print-zoom-value"
                :aria-label="`Zoom ${zoomPercent}%. Fit to screen`"
                title="Fit to screen"
                @click="zoom = null"
              >
                {{ zoomPercent }}%
              </button>
              <button
                type="button"
                class="print-icon-button"
                aria-label="Zoom in"
                :disabled="zoomPercent >= 300"
                @click="zoomBy(10)"
              >
                <i class="pi pi-plus" aria-hidden="true"></i>
              </button>
            </div>
            <p class="print-save-state" :class="`is-${saveState}`" role="status" aria-live="polite">
              <i
                :class="
                  saveState === 'saved'
                    ? 'pi pi-check'
                    : saveState === 'demo'
                      ? 'pi pi-info-circle'
                      : saveState === 'error' || saveState === 'blocked'
                        ? 'pi pi-exclamation-circle'
                        : 'pi pi-cloud-upload'
                "
                aria-hidden="true"
              ></i>
              <span>{{ saveLabel }}</span>
              <button
                v-if="saveState === 'error'"
                type="button"
                class="print-link-button"
                :title="saveError"
                @click="runSave"
              >
                Retry
              </button>
            </p>
          </div>

          <div ref="stage" class="print-stage">
            <div class="print-stage-scroll">
              <div
                v-for="side in ['front', 'back'] as const"
                :key="side"
                class="print-side"
                :class="{ 'is-selected': selectedSide === side }"
              >
                <p class="eyebrow print-side-label">{{ side.toUpperCase() }}</p>
                <button
                  type="button"
                  class="print-side-card"
                  :aria-pressed="selectedSide === side"
                  :aria-label="`${sideLabel(side)} of the card${selectedSide === side ? ' (selected)' : ''}`"
                  :style="{
                    width: `${displayWidth}px`,
                    aspectRatio: `${trim.width} / ${trim.height}`,
                  }"
                  @click="selectedSide = side"
                >
                  <Skeleton v-if="!ready || !data" width="100%" height="100%" border-radius="0" />
                  <PrintCardCanvas
                    v-else
                    :design="design"
                    :data="data"
                    :side="side"
                    :assets="assets"
                    :width="displayWidth"
                    :label="`${sideLabel(side)} of your business card`"
                  />
                  <span
                    v-if="ready && design.showGuides && selectedSide === side"
                    class="print-safe-guide"
                    :style="guideInset"
                    aria-hidden="true"
                  ></span>
                </button>
              </div>
            </div>
          </div>
          <p class="print-size-note">
            <span>{{ CARD_SIZES[design.size].label }}</span>
            <span aria-hidden="true">·</span>
            <span>3 mm bleed added in the download</span>
          </p>
          <div class="print-digital">
            <TextLink v-if="profileId" :to="{ name: 'profile-edit', params: { id: profileId } }"
              >Create digital version</TextLink
            >
          </div>
        </section>

        <aside v-if="desktop" class="print-dock" aria-label="Design tools">
          <div class="ops-tabs sharing-tabs print-dock-tabs" role="tablist">
            <button
              v-for="panel in ['templates', 'colors', 'edit', 'upload'] as const"
              :key="panel"
              type="button"
              role="tab"
              class="ops-tab"
              :class="{ 'is-active': dockTab === panel }"
              :aria-selected="dockTab === panel"
              @click="dockTab = panel"
            >
              {{ panel === 'upload' ? 'Image' : PANEL_TITLES[panel] }}
            </button>
          </div>
          <fieldset class="print-fieldset" :disabled="!ready">
            <legend class="visually-hidden">Design tools</legend>
            <template
              v-for="panel in ['templates', 'colors', 'edit', 'upload'] as const"
              :key="panel"
            >
              <PrintCardSheet
                v-if="dockTab === panel"
                :open="true"
                docked
                :title="PANEL_TITLES[panel]"
                :panel-id="`print-dock-${panel}`"
              >
                <Skeleton v-if="!ready || !data" height="220px" border-radius="10px" />
                <template v-else>
                  <TemplatesPanel
                    v-if="panel === 'templates'"
                    :design="design"
                    :data="data"
                    :assets="assets"
                    @select="
                      (key) => update((draft) => Object.assign(draft, applyTemplate(draft, key)))
                    "
                  />
                  <ColorsPanel
                    v-else-if="panel === 'colors'"
                    :colors="design.colors"
                    :brand="branded ? brand : null"
                    @change="
                      (patch, group) => update((draft) => Object.assign(draft.colors, patch), group)
                    "
                  />
                  <EditPanel
                    v-else-if="panel === 'edit'"
                    :design="design"
                    :side="selectedSide"
                    :data="data"
                    @select-side="selectedSide = $event"
                    @fields="(fields) => update((draft) => (draft[selectedSide].fields = fields))"
                    @override="
                      (field, text) =>
                        update((draft) => (draft.overrides[field] = text), `override-${field}`)
                    "
                    @side="
                      (patch, group) =>
                        update((draft) => Object.assign(draft[selectedSide], patch), group)
                    "
                    @qr="
                      (patch, group) =>
                        update((draft) => Object.assign(draft[selectedSide].qr, patch), group)
                    "
                  />
                  <BackgroundPanel
                    v-else
                    :design="design"
                    :side="selectedSide"
                    :uploading="uploading"
                    :error="uploadError"
                    @select-side="selectedSide = $event"
                    @upload="onUpload"
                    @change="
                      (patch) =>
                        update((draft) => Object.assign(draft[selectedSide].image ?? {}, patch))
                    "
                    @remove="update((draft) => (draft[selectedSide].image = null))"
                  />
                </template>
              </PrintCardSheet>
            </template>
          </fieldset>
        </aside>
      </div>

      <template v-if="!desktop && ready && data">
        <PrintCardFab :open="fabOpen" @toggle="fabOpen = $event" @action="openPanel" />
        <PrintCardSheet
          v-for="panel in ['templates', 'colors', 'edit', 'upload'] as const"
          :key="panel"
          :open="sheet === panel"
          :docked="false"
          :title="PANEL_TITLES[panel]"
          :panel-id="`print-sheet-${panel}`"
          fallback-focus=".print-fab-button"
          @close="sheet = null"
        >
          <TemplatesPanel
            v-if="panel === 'templates'"
            :design="design"
            :data="data"
            :assets="assets"
            @select="(key) => update((draft) => Object.assign(draft, applyTemplate(draft, key)))"
          />
          <ColorsPanel
            v-else-if="panel === 'colors'"
            :colors="design.colors"
            :brand="branded ? brand : null"
            @change="(patch, group) => update((draft) => Object.assign(draft.colors, patch), group)"
          />
          <EditPanel
            v-else-if="panel === 'edit'"
            :design="design"
            :side="selectedSide"
            :data="data"
            @select-side="selectedSide = $event"
            @fields="(fields) => update((draft) => (draft[selectedSide].fields = fields))"
            @override="
              (field, text) =>
                update((draft) => (draft.overrides[field] = text), `override-${field}`)
            "
            @side="
              (patch, group) => update((draft) => Object.assign(draft[selectedSide], patch), group)
            "
            @qr="
              (patch, group) =>
                update((draft) => Object.assign(draft[selectedSide].qr, patch), group)
            "
          />
          <BackgroundPanel
            v-else
            :design="design"
            :side="selectedSide"
            :uploading="uploading"
            :error="uploadError"
            @select-side="selectedSide = $event"
            @upload="onUpload"
            @change="
              (patch) => update((draft) => Object.assign(draft[selectedSide].image ?? {}, patch))
            "
            @remove="update((draft) => (draft[selectedSide].image = null))"
          />
        </PrintCardSheet>
      </template>
    </template>
  </main>
</template>
