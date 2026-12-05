<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import { useSaveSignatureSettings, useSignatureSettings } from '../../../queries/sharing'
import { errorMessage, ServiceError } from '../../../services/errors'
import type { SignatureFields } from '../../../services/sharing'
import { copyHtml, copyText, downloadFile } from '../../../utils/clipboard'
import { confirmAction, formatRelative, profileUrl } from '../../../utils/format'
import ProfilePicker from '../components/ProfilePicker.vue'
import SignatureForm from '../components/SignatureForm.vue'
import SignatureInstall from '../components/SignatureInstall.vue'
import SignaturePreview from '../components/SignaturePreview.vue'
import { useBrandColour } from '../composables/useBrandColour'
import { useSelectedProfile } from '../composables/useSelectedProfile'
import { downloadName, withSource } from '../utils/links'
import {
  buildSignatureHtml,
  isDataImage,
  signatureDocument,
  signatureFieldsFromProfile,
  signaturePlainText,
  type SignatureDesign,
} from '../utils/signature'

/** Email signature generator: fields, layout, live preview, copy / download and install steps. */
const toast = useToast()
const { profiles, profileId, profile, isPending, error } = useSelectedProfile()
const { ready: brandReady, branded, brand } = useBrandColour(profile)
const settingsQuery = useSignatureSettings(profileId)
const save = useSaveSignatureSettings()

const DEFAULT_DESIGN: SignatureDesign = { template: 'classic', accent: '#c4622d', font: 'arial' }
const fields = ref<SignatureFields | null>(null)
const design = ref<SignatureDesign>({ ...DEFAULT_DESIGN })
const errors = ref<Record<string, string>>({})
const formError = ref('')
const loading = computed(() => isPending.value || settingsQuery.isPending.value || !fields.value)

// Load saved settings, or start from the profile.
let loadedFor = ''
watch(
  () =>
    [
      profile.value,
      settingsQuery.data.value,
      settingsQuery.isPending.value,
      brandReady.value,
    ] as const,
  ([current, saved, pending, ready]) => {
    if (!current || pending || loadedFor === current.id) return
    // A new signature starts in the brand colour, so wait until the plan is known.
    if (!saved && !ready) return
    loadedFor = current.id
    errors.value = {}
    formError.value = ''
    if (saved) {
      fields.value = saved.fields
      design.value = { template: saved.template, accent: saved.accent, font: saved.font }
    } else {
      fields.value = signatureFieldsFromProfile(current)
      design.value = { ...DEFAULT_DESIGN, accent: brand.value }
    }
  },
  { immediate: true },
)
watch(profileId, () => {
  loadedFor = ''
  fields.value = null
})

const BLANK: SignatureFields = {
  fullName: '',
  jobTitle: '',
  company: '',
  photoUrl: null,
  logoUrl: null,
  phone: '',
  email: '',
  website: '',
  socials: [],
  showProfileLink: true,
  buttonText: '',
}
/** The form always renders (labels are static); while loading it shows empty, disabled fields. */
const formFields = computed<SignatureFields>({
  get: () => fields.value ?? BLANK,
  set: (value) => {
    if (fields.value) fields.value = value
  },
})

const link = computed(() =>
  profile.value ? withSource(profileUrl(profile.value.slug), 'email-signature') : '',
)
const input = computed(() => (fields.value ? { ...fields.value, profileLink: link.value } : null))
const html = computed(() => (input.value ? buildSignatureHtml(input.value, design.value) : ''))
const documentHtml = computed(() =>
  signatureDocument(html.value, `${fields.value?.fullName ?? ''} email signature`),
)
const hasDataImages = computed(
  () => isDataImage(fields.value?.photoUrl ?? null) || isDataImage(fields.value?.logoUrl ?? null),
)
const linkIsLocal = computed(
  () => /^https?:\/\/(localhost|127\.)/.test(link.value) || link.value.startsWith('http:'),
)

async function copySignature() {
  if (!input.value) return
  await copyHtml(html.value, signaturePlainText(input.value))
  toast.add({
    severity: 'success',
    summary: 'Signature copied',
    detail: 'Paste it into your email app’s signature settings.',
    life: 2400,
  })
}

async function copySource() {
  await copyText(html.value)
  toast.add({ severity: 'success', summary: 'HTML copied', life: 2400 })
}

function download() {
  downloadFile(
    downloadName('kedak-signature', profile.value?.slug ?? 'profile', 'html'),
    documentHtml.value,
    'text/html',
  )
  toast.add({ severity: 'success', summary: 'Signature downloaded', life: 2400 })
}

async function saveSettings() {
  if (!profileId.value || !fields.value) return
  errors.value = {}
  formError.value = ''
  try {
    await save.mutateAsync({
      profileId: profileId.value,
      settings: { ...design.value, fields: fields.value },
    })
    toast.add({ severity: 'success', summary: 'Signature saved', life: 2400 })
  } catch (err) {
    if (err instanceof ServiceError) errors.value = err.fields
    formError.value = errorMessage(err)
  }
}

function resetFromProfile() {
  if (!profile.value) return
  if (
    !confirmAction(
      'Replace the signature details with the ones from this profile? Unsaved edits are lost.',
    )
  )
    return
  fields.value = signatureFieldsFromProfile(profile.value)
  errors.value = {}
}
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE / EMAIL SIGNATURE"
      title="Email signature."
      intro="A branded signature that links to your Kedak profile. Works in Gmail, Outlook and Apple Mail."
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

      <div class="order-layout sharing-layout signature-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="sig-details">
            <div class="connect-card-head">
              <h2 id="sig-details">Details and design</h2>
              <span v-if="settingsQuery.data.value" class="settings-badge is-ok">
                Saved {{ formatRelative(settingsQuery.data.value.updatedAt) }}
              </span>
              <span v-else-if="!loading" class="settings-badge is-warn">Not saved yet</span>
            </div>
            <SignatureForm
              v-model:fields="formFields"
              v-model:design="design"
              :profile="profile"
              :errors="errors"
              :disabled="loading"
              :brand="branded ? brand : null"
              :aria-busy="loading || undefined"
            />
            <p v-if="formError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ formError }}
            </p>
            <div class="connect-inline-actions sharing-gap-top">
              <ActionButton
                kind="save"
                label="Save signature"
                type="button"
                :loading="save.isPending.value"
                :disabled="loading"
                @click="saveSettings"
              />
              <ActionButton
                kind="cancel"
                icon="pi pi-refresh"
                label="Reset from profile"
                :disabled="loading"
                @click="resetFromProfile"
              />
            </div>
          </section>
        </div>

        <aside class="order-secondary signature-aside">
          <section class="info-card ops-panel" aria-labelledby="sig-preview">
            <h2 id="sig-preview">Preview</h2>
            <SignaturePreview :html="documentHtml" :loading="loading" />
            <NoticePanel
              v-if="hasDataImages"
              title="Some images aren’t uploaded"
              tone="warning"
              icon="pi pi-image"
              class="sharing-notice-tight"
            >
              Add them again with the upload buttons so every email app can show them.
            </NoticePanel>
            <p v-if="linkIsLocal" class="settings-note">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              <span
                >You’re on a local preview address, so the button links to the https version of it.
                It works once the app is deployed.</span
              >
            </p>
            <div class="signature-actions">
              <Button
                class="kedak-action"
                icon="pi pi-copy"
                label="Copy signature"
                :disabled="loading"
                @click="copySignature"
              />
              <button
                type="button"
                class="text-link text-link--forward sharing-text-button"
                :disabled="loading"
                @click="copySource"
              >
                <span class="text-link-label">Copy HTML source</span>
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
              <ActionButton
                kind="edit"
                icon="pi pi-download"
                label="Download .html"
                compact
                :disabled="loading"
                @click="download"
              />
            </div>
          </section>

          <section class="info-card ops-panel" aria-labelledby="sig-install">
            <h2 id="sig-install">Add it to your email</h2>
            <SignatureInstall />
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
