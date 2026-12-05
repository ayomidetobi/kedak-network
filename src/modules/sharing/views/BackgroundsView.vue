<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import { useBackgroundSettings, useSaveBackgroundSettings } from '../../../queries/sharing'
import { errorMessage } from '../../../services/errors'
import { DEFAULT_BACKGROUND, type BackgroundSettings } from '../../../services/sharing'
import { downloadFile } from '../../../utils/clipboard'
import { profileUrl } from '../../../utils/format'
import BackgroundCanvas from '../components/BackgroundCanvas.vue'
import ProfilePicker from '../components/ProfilePicker.vue'
import { useBrandColour } from '../composables/useBrandColour'
import { useSelectedProfile } from '../composables/useSelectedProfile'
import { BACKGROUND_TEMPLATES, loadImage, type BackgroundData } from '../utils/backgrounds'
import { downloadName, withSource } from '../utils/links'

/** Virtual backgrounds for video calls, drawn at 1920×1080 with the profile's details. */
const toast = useToast()
const { profiles, profileId, profile, isPending, error } = useSelectedProfile()
const { branded, brand } = useBrandColour(profile)
// "Brand" is offered on Pro and Team (and kept visible if it's the saved choice).
const templates = computed(() =>
  BACKGROUND_TEMPLATES.filter(
    (item) => item.key !== 'brand' || branded.value || settings.value.template === 'brand',
  ),
)
const settingsQuery = useBackgroundSettings(profileId)
const save = useSaveBackgroundSettings()

const settings = ref<BackgroundSettings>({ ...DEFAULT_BACKGROUND })
let loadedFor = ''
watch(
  () => [settingsQuery.data.value, profileId.value] as const,
  ([saved, id]) => {
    if (saved && id && loadedFor !== id) {
      loadedFor = id
      settings.value = { ...saved }
    }
  },
  { immediate: true },
)
watch(profileId, () => (loadedFor = ''))

let timer: ReturnType<typeof setTimeout> | undefined
watch(
  settings,
  (next) => {
    const id = profileId.value
    if (!id || loadedFor !== id) return
    if (JSON.stringify(settingsQuery.data.value) === JSON.stringify(next)) return
    clearTimeout(timer)
    timer = setTimeout(() => save.mutate({ profileId: id, settings: next }), 400)
  },
  { deep: true },
)
onBeforeUnmount(() => clearTimeout(timer))

// Images load asynchronously; the canvases redraw when they arrive.
const photo = shallowRef<HTMLImageElement | null>(null)
const logo = shallowRef<HTMLImageElement | null>(null)
watch(
  () =>
    [
      profile.value?.photoUrl,
      profile.value?.branding.logoUrl ?? profile.value?.companyProfile.logoUrl,
    ] as const,
  async ([photoUrl, logoUrl]) => {
    const [p, l] = await Promise.all([loadImage(photoUrl ?? null), loadImage(logoUrl ?? null)])
    photo.value = p
    logo.value = l
  },
  { immediate: true },
)

const data = computed<BackgroundData | null>(() => {
  const current = profile.value
  if (!current) return null
  return {
    fullName: current.fullName,
    jobTitle: current.jobTitle,
    company: current.company || current.companyProfile.name,
    displayUrl: `${window.location.host}/@${current.slug}`,
    qrValue: withSource(profileUrl(current.slug), 'link'),
    photo: photo.value,
    logo: logo.value,
    accent: brand.value,
  }
})
const loading = computed(() => isPending.value || settingsQuery.isPending.value || !data.value)

const large = ref<InstanceType<typeof BackgroundCanvas> | null>(null)
function download() {
  if (!large.value) return
  try {
    const name = downloadName(
      `kedak-background-${settings.value.template}`,
      profile.value?.slug ?? 'profile',
      'png',
    )
    downloadFile(name, large.value.toPng())
    toast.add({
      severity: 'success',
      summary: 'Background downloaded',
      detail: '1920 × 1080 PNG',
      life: 2400,
    })
  } catch (err) {
    toast.add({
      severity: 'error',
      summary: 'Couldn’t create the image',
      detail: errorMessage(err),
      life: 4000,
    })
  }
}

function set(patch: Partial<BackgroundSettings>) {
  settings.value = { ...settings.value, ...patch }
}

const toggles = [
  {
    key: 'showQr',
    label: 'QR code to my profile',
    hint: 'People on the call can scan it from their phone.',
  },
  {
    key: 'showPhoto',
    label: 'Profile photo',
    hint: 'Shown above your name when the profile has one.',
  },
  { key: 'showLogo', label: 'Company logo', hint: 'Top corner, when the profile has a logo.' },
] as const

const tips = [
  { app: 'Zoom', steps: 'Settings → Background & effects → Virtual backgrounds → + → Add image.' },
  {
    app: 'Microsoft Teams',
    steps:
      'Before joining: Effects and avatars → Background filters → + Add new. In a call: More → Video effects.',
  },
  {
    app: 'Google Meet',
    steps:
      'Before joining or in a call: Apply visual effects (sparkle icon) → Backgrounds → + Upload a background.',
  },
]
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE / BACKGROUNDS"
      title="Virtual backgrounds."
      intro="Branded backgrounds for Zoom, Teams and Google Meet with your name and a QR code to your profile."
    />

    <NoticePanel
      v-if="error"
      title="Your profiles couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(error) }}
    </NoticePanel>

    <template v-else>
      <div class="sharing-toolbar">
        <ProfilePicker v-model="profileId" :profiles="profiles" :loading="isPending" />
      </div>

      <div class="order-layout sharing-layout backgrounds-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="bg-preview">
            <div class="connect-card-head">
              <h2 id="bg-preview">Preview</h2>
              <span class="settings-badge">1920 × 1080</span>
            </div>
            <div class="background-stage">
              <Skeleton v-if="loading" width="100%" height="100%" border-radius="10px" />
              <BackgroundCanvas
                v-else-if="data"
                ref="large"
                :settings="settings"
                :data="data"
                :scale="0.5"
                :label="`${BACKGROUND_TEMPLATES.find((t) => t.key === settings.template)?.label} background for ${data.fullName}`"
              />
              <span class="background-safe-zone" aria-hidden="true"
                ><small>You sit here</small></span
              >
            </div>
            <p class="settings-note">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              <span>
                Details stay in the outer third so you never cover them. Your own preview may look
                mirrored; everyone else sees the text the right way round.
              </span>
            </p>
            <div class="connect-inline-actions sharing-gap-top">
              <Button
                class="kedak-action"
                icon="pi pi-download"
                label="Download PNG"
                :disabled="loading"
                @click="download"
              />
            </div>
          </section>

          <section class="info-card ops-panel" aria-labelledby="bg-templates">
            <h2 id="bg-templates">Templates</h2>
            <div class="background-grid" role="radiogroup" aria-labelledby="bg-templates">
              <button
                v-for="template in templates"
                :key="template.key"
                type="button"
                role="radio"
                class="background-thumb"
                :class="{ 'is-active': settings.template === template.key }"
                :aria-checked="settings.template === template.key"
                :disabled="loading"
                @click="set({ template: template.key })"
              >
                <span class="background-thumb-frame">
                  <Skeleton v-if="loading || !data" width="100%" height="100%" />
                  <BackgroundCanvas
                    v-else
                    :settings="{ ...settings, template: template.key }"
                    :data="data"
                    :scale="0.16"
                    :label="''"
                    aria-hidden="true"
                  />
                </span>
                <strong>{{ template.label }}</strong>
                <small>{{ template.description }}</small>
              </button>
            </div>
          </section>
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel" aria-labelledby="bg-options">
            <h2 id="bg-options">Options</h2>
            <fieldset class="sharing-options" :disabled="loading">
              <legend class="visually-hidden">Background options</legend>
              <div class="sharing-option">
                <span id="bg-position" class="people-label">Details position</span>
                <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="bg-position">
                  <button
                    v-for="option in ['left', 'right'] as const"
                    :key="option"
                    type="button"
                    role="radio"
                    class="ops-tab"
                    :class="{ 'is-active': settings.position === option }"
                    :aria-checked="settings.position === option"
                    @click="set({ position: option })"
                  >
                    <i
                      :class="option === 'left' ? 'pi pi-align-left' : 'pi pi-align-right'"
                      aria-hidden="true"
                    ></i>
                    {{ option === 'left' ? 'Left' : 'Right' }}
                  </button>
                </div>
              </div>
              <label v-for="toggle in toggles" :key="toggle.key" class="people-check">
                <input
                  type="checkbox"
                  :checked="settings[toggle.key]"
                  @change="set({ [toggle.key]: ($event.target as HTMLInputElement).checked })"
                />
                <span>
                  <strong>{{ toggle.label }}</strong>
                  <small>{{ toggle.hint }}</small>
                </span>
              </label>
            </fieldset>
            <p class="settings-note">
              <i class="pi pi-check" aria-hidden="true"></i>
              <span>Your choices are saved for this profile.</span>
            </p>
          </section>

          <section class="info-card ops-panel" aria-labelledby="bg-tips">
            <h2 id="bg-tips">Use it in your call app</h2>
            <dl class="background-tips">
              <template v-for="tip in tips" :key="tip.app">
                <dt>{{ tip.app }}</dt>
                <dd>{{ tip.steps }}</dd>
              </template>
            </dl>
            <p class="settings-note">
              <i class="pi pi-lightbulb" aria-hidden="true"></i>
              <span
                >Turn off “Mirror my video” in Zoom if you want your own view to match what others
                see.</span
              >
            </p>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
