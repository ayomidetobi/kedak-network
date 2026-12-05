<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import Textarea from 'primevue/textarea'
import BarsLoader from '../../../components/BarsLoader.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import TextLink from '../../../components/TextLink.vue'
import { useCreateContact, useScanCard, useScanQuota, useTags } from '../../../queries/contacts'
import { errorMessage } from '../../../services/errors'
import { problemFrom } from '../../../services/http'
import type { ContactInput } from '../../../types/network'
import { readNativeCode } from '../utils/nativeQr'
import { prepareImage, toJpeg } from '../utils/scanImage'
import { isEmptyDraft, parseQr, parseText, type QrResult, type ScanDraft } from '../utils/scanParse'
import ContactForm from './ContactForm.vue'

/**
 * Scan a business card, event badge or QR code into a new contact. Used on contacts/scan and in
 * the "Scan someone" view of the QR code page.
 *
 * Order, cheapest and most exact first:
 * 1. The browser's own QR reader (if it has one): a vCard or Kedak link is exact, no AI needed.
 * 2. The AI reader on the API (counts against the plan's monthly `cardScans`).
 * 3. Only if the AI can't help (allowance used up, unavailable, offline): the on-device readers
 *    in utils/scanFallback.ts, loaded on demand, zxing only when the browser has no QR reader.
 */
const router = useRouter()
const toast = useToast()
const tags = useTags()
const quota = useScanQuota()
const scanCard = useScanCard()
const create = useCreateContact()

type Mode = 'photo' | 'paste'
type Step = 'pick' | 'reading' | 'review' | 'kedak' | 'empty' | 'failed'
type Source = 'qr' | 'ai' | 'device' | 'paste'
type FallbackReason = 'limit' | 'unavailable' | 'offline' | null

const mode = ref<Mode>('photo')
const step = ref<Step>('pick')
const status = ref('')
const progress = ref(0)
const draft = ref<ScanDraft | null>(null)
const source = ref<Source>('ai')
const fallbackReason = ref<FallbackReason>(null)
const rawText = ref('')
const kedakPath = ref('')
const failure = ref<unknown>(null)
const pasted = ref('')
const previewUrl = ref('')
const saveError = ref<unknown>(null)
const formKey = ref(0)
const cameraInput = ref<HTMLInputElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

const saving = computed(() => create.isPending.value)
const percent = computed(() => Math.round(progress.value * 100))
const quotaLine = computed(() => {
  const value = quota.data.value
  if (!value || value.limit === null) return ''
  const reset = new Date(value.resetsAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
  return value.remaining
    ? `${value.remaining} of ${value.limit} AI scans left this month.`
    : `You’ve used this month’s ${value.limit} AI scans. They reset on ${reset}; until then cards are read on your device.`
})

const tabs: { value: Mode; label: string; icon: string }[] = [
  { value: 'photo', label: 'Photo', icon: 'pi pi-camera' },
  { value: 'paste', label: 'Paste text', icon: 'pi pi-align-left' },
]

function setPreview(file: Blob | null) {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = file ? URL.createObjectURL(file) : ''
}

onBeforeUnmount(() => setPreview(null))

function reset() {
  step.value = 'pick'
  draft.value = null
  rawText.value = ''
  kedakPath.value = ''
  failure.value = null
  saveError.value = null
  fallbackReason.value = null
  progress.value = 0
  setPreview(null)
}

function showDraft(next: ScanDraft, from: Source, raw = '') {
  source.value = from
  rawText.value = raw.trim()
  if (isEmptyDraft(next)) {
    step.value = 'empty'
    return
  }
  draft.value = next
  formKey.value += 1
  step.value = 'review'
}

/** A QR code with a full contact (or a Kedak link) ends the scan; true when it did. */
function useCode(text: string | null, from: Source): boolean {
  if (!text) return false
  const result: QrResult = parseQr(text, window.location.hostname)
  if (result.kind === 'kedak') {
    kedakPath.value = result.path
    step.value = 'kedak'
    return true
  }
  // A badge's QR code often only links to the event: not enough on its own.
  if (result.kind === 'contact' && Object.keys(result.draft).some((key) => key !== 'website')) {
    showDraft(result.draft, from, text)
    return true
  }
  return false
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // the same photo can be picked again
  if (!file) return
  reset()
  setPreview(file)
  step.value = 'reading'
  status.value = 'Reading the card…'
  try {
    const canvas = await prepareImage(file)

    // 1. The browser's own QR reader (nothing to download).
    const native = await readNativeCode(canvas)
    if (native.supported && useCode(native.text, 'qr')) return

    // 2. The AI reader.
    if (navigator.onLine === false) {
      fallbackReason.value = 'offline'
    } else if (quota.data.value?.remaining === 0) {
      fallbackReason.value = 'limit'
    } else {
      try {
        const result = await scanCard.mutateAsync(await toJpeg(canvas))
        showDraft(result.draft, 'ai')
        return
      } catch (problem) {
        const details = problemFrom(problem)
        if (details?.status === 422) throw problem // not a usable photo: say so
        fallbackReason.value = details?.code === 'limit_reached' ? 'limit' : 'unavailable'
        if (details?.code === 'limit_reached') void quota.refetch()
      }
    }

    // 3. On-device readers, loaded only now.
    status.value = 'Reading on your device…'
    const fallback = await import('../utils/scanFallback')
    const code = native.supported ? null : await fallback.readCode(canvas).catch(() => null)
    if (useCode(code, 'device')) return
    const text = await fallback.readText(canvas, (value, state) => {
      const recognizing = state.startsWith('recognizing')
      progress.value = recognizing ? value : 0
      status.value = recognizing ? 'Reading on your device…' : 'Getting the reader ready…'
    })
    showDraft(parseText(text), 'device', [code, text].filter(Boolean).join('\n\n'))
  } catch (problem) {
    failure.value = problem
    step.value = 'failed'
  }
}

function readPasted() {
  reset()
  showDraft(parseText(pasted.value), 'paste', pasted.value)
}

async function save(input: ContactInput) {
  saveError.value = null
  try {
    // The text that was read is only shown while checking (collapsed); it isn't saved.
    const saved = await create.mutateAsync({ ...input, source: 'scan' })
    toast.add({ severity: 'success', summary: 'Contact added', life: 2400 })
    await router.push({ name: 'contact', params: { id: saved.id } })
  } catch (problem) {
    saveError.value = problem
  }
}
</script>

<template>
  <div class="conn-scan">
    <input
      ref="cameraInput"
      class="visually-hidden"
      type="file"
      accept="image/*"
      capture="environment"
      tabindex="-1"
      aria-hidden="true"
      @change="onFile"
    />
    <input
      ref="fileInput"
      class="visually-hidden"
      type="file"
      accept="image/*"
      tabindex="-1"
      aria-hidden="true"
      @change="onFile"
    />

    <section v-if="step === 'pick'" class="info-card ops-panel" aria-labelledby="scan-start-title">
      <h2 id="scan-start-title" class="visually-hidden">Scan</h2>
      <div class="ops-tabs conn-tabs" role="tablist" aria-label="How to scan">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          role="tab"
          class="ops-tab"
          :class="{ 'is-active': mode === tab.value }"
          :aria-selected="mode === tab.value"
          @click="mode = tab.value"
        >
          <i :class="tab.icon" aria-hidden="true"></i> {{ tab.label }}
        </button>
      </div>

      <div v-if="mode === 'photo'" class="conn-scan-pick" role="tabpanel">
        <div class="conn-scan-drop">
          <span class="icon-tile" aria-hidden="true"><i class="pi pi-id-card"></i></span>
          <p><strong>A business card, badge or QR code</strong></p>
          <div class="conn-scan-actions">
            <Button
              class="kedak-action"
              icon="pi pi-camera"
              label="Take a photo"
              @click="cameraInput?.click()"
            />
            <button type="button" class="conn-link-button" @click="fileInput?.click()">
              Choose an image
            </button>
          </div>
        </div>
        <p v-if="quotaLine" class="settings-note conn-scan-quota">
          <i class="pi pi-sparkles" aria-hidden="true"></i>
          <span>
            {{ quotaLine }}
            <TextLink v-if="quota.data.value?.remaining === 0" :to="{ name: 'plans' }"
              >Get more AI scans</TextLink
            >
          </span>
        </p>
        <ul class="conn-scan-tips">
          <li>Lay the card flat in good light and fill the frame.</li>
          <li>If a badge has a QR code, include it. It’s read first and is the most accurate.</li>
          <li>
            The photo is sent to our card reader to fill in the details, then discarded. It isn’t
            stored.
          </li>
        </ul>
      </div>

      <form v-else class="conn-scan-pick" role="tabpanel" @submit.prevent="readPasted">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            id="scan-paste"
            v-model="pasted"
            rows="7"
            auto-resize
            class="conn-scan-textarea"
          />
          <label for="scan-paste">Paste an email signature or contact details</label>
        </FloatLabel>
        <div class="conn-scan-actions">
          <Button
            type="submit"
            class="kedak-action"
            icon="pi pi-arrow-right"
            icon-pos="right"
            label="Fill in the form"
            :disabled="!pasted.trim()"
          />
        </div>
      </form>
    </section>

    <section
      v-else-if="step === 'reading'"
      class="info-card ops-panel conn-scan-reading"
      aria-live="polite"
    >
      <h2 class="visually-hidden">Reading the photo</h2>
      <img v-if="previewUrl" :src="previewUrl" alt="" class="conn-scan-thumb" />
      <BarsLoader size="large" :label="status" />
      <p class="conn-scan-status">
        {{ status }}<template v-if="percent > 0"> {{ percent }}%</template>
      </p>
    </section>

    <NoticePanel v-else-if="step === 'kedak'" title="This is a Kedak profile." icon="pi pi-id-card">
      Open it and save them from there. Their details then stay up to date when they change their
      profile.
      <template #actions>
        <Button
          as="router-link"
          :to="kedakPath"
          class="kedak-action"
          icon="pi pi-external-link"
          label="Open profile"
        />
        <button type="button" class="conn-link-button" @click="reset">Scan another</button>
      </template>
    </NoticePanel>

    <NoticePanel
      v-else-if="step === 'empty'"
      title="We couldn’t find any details."
      tone="warning"
      icon="pi pi-search"
    >
      Try a sharper photo in better light, or type the details in yourself.
      <template #actions>
        <Button class="kedak-action" icon="pi pi-camera" label="Try again" @click="reset" />
        <TextLink :to="{ name: 'contact-new' }">Type them in</TextLink>
      </template>
    </NoticePanel>

    <NoticePanel
      v-else-if="step === 'failed'"
      title="The photo couldn’t be read."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(failure, 'Try another photo, or type the details in.') }}
      <template #actions>
        <Button class="kedak-action" icon="pi pi-camera" label="Try again" @click="reset" />
        <TextLink :to="{ name: 'contact-new' }">Type them in</TextLink>
      </template>
    </NoticePanel>

    <template v-else-if="step === 'review'">
      <div class="conn-scan-review-head">
        <p class="settings-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span v-if="fallbackReason === 'limit'">
            You’ve used this month’s AI scans, so this card was read on your device. Check it
            carefully.
            <TextLink :to="{ name: 'plans' }">Get more AI scans</TextLink>
          </span>
          <span v-else-if="fallbackReason">
            The AI reader wasn’t available, so this card was read on your device. Check it
            carefully.
          </span>
          <span v-else>Check every field before you save.</span>
        </p>
        <button type="button" class="conn-link-button" @click="reset">Scan another</button>
      </div>
      <div class="conn-scan-review">
        <aside v-if="previewUrl || rawText" class="conn-scan-source" aria-label="What was scanned">
          <img
            v-if="previewUrl"
            :src="previewUrl"
            alt="The scanned photo"
            class="conn-scan-thumb"
          />
          <details v-if="rawText" class="conn-scan-raw">
            <summary>Text we read</summary>
            <pre>{{ rawText }}</pre>
            <small v-if="source === 'device' || source === 'paste'"
              >Saved with the contact as a private note.</small
            >
          </details>
        </aside>
        <ContactForm
          :key="formKey"
          :draft="draft"
          :tags="tags.data.value ?? []"
          :tags-loading="tags.isPending.value"
          :saving="saving"
          :error="saveError"
          submit-label="Save contact"
          @submit="save"
          @cancel="reset"
        />
      </div>
    </template>
  </div>
</template>
