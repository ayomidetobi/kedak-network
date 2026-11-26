<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import BarsLoader from '../../../../components/BarsLoader.vue'
import TextLink from '../../../../components/TextLink.vue'
import { errorMessage, fieldError, ServiceError } from '../../../../services/errors'
import { formatNumber } from '../../../../utils/format'
import { useAddCardBatch, usePreviewCardBatch } from '../../queries/cards'
import {
  CARD_FINISHES,
  MAX_BATCH,
  SERIAL_PREFIX,
  formatSerial,
  parseSerialList,
} from '../../services/cards'
import type { CardBatchInput, CardBatchPreview, CardBatchResult, CardFinish } from '../../types'

/**
 * "Add cards": a new production batch of unclaimed cards, either a serial range (fixed
 * KD-NFC- prefix, start number, count) or a pasted / uploaded CSV of serials. A dry run checks
 * the input while typing (format, duplicates in the list, serials already in the inventory);
 * duplicates are only skipped when the person ticks the box. Ends on a result summary.
 */
const props = withDefaults(defineProps<{ nextSerialNumber?: number }>(), {
  nextSerialNumber: 1,
})
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ added: [result: CardBatchResult] }>()

const id = useId()
const mode = ref<'range' | 'list'>('range')
const start = ref('')
const count = ref('50')
const listText = ref('')
const fileName = ref('')
const batch = ref('')
const finish = ref<CardFinish>('Black')
const notes = ref('')
const skipDuplicates = ref(false)
const preview = ref<CardBatchPreview | null>(null)
const previewError = ref<unknown>(null)
const submitError = ref<unknown>(null)
const result = ref<CardBatchResult | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

const check = usePreviewCardBatch()
const add = useAddCardBatch()

function defaultBatch(): string {
  return `${new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(new Date())} run`
}

watch(visible, (open) => {
  if (!open) return
  mode.value = 'range'
  start.value = String(props.nextSerialNumber)
  count.value = '50'
  listText.value = ''
  fileName.value = ''
  batch.value = defaultBatch()
  finish.value = 'Black'
  notes.value = ''
  skipDuplicates.value = false
  preview.value = null
  previewError.value = null
  submitError.value = null
  result.value = null
  runCheck()
})

const listRows = computed(() => parseSerialList(listText.value))

/** What the current inputs would send (without batch details). */
const draft = computed<CardBatchInput | null>(() => {
  if (mode.value === 'range') {
    if (!start.value.trim() || !count.value.trim()) return null
    return {
      mode: 'range',
      start: Number(start.value),
      count: Number(count.value),
      batch: batch.value,
    }
  }
  if (!listRows.value.length) return null
  return { mode: 'list', serials: listRows.value.map((row) => row.value), batch: batch.value }
})

let timer: ReturnType<typeof setTimeout> | undefined
let sequence = 0
function runCheck() {
  clearTimeout(timer)
  const input = draft.value
  if (!input) {
    preview.value = null
    previewError.value = null
    return
  }
  timer = setTimeout(async () => {
    const mine = ++sequence
    try {
      const checked = await check.mutateAsync(input)
      if (mine !== sequence) return
      preview.value = checked
      previewError.value = null
    } catch (caught) {
      if (mine !== sequence) return
      preview.value = null
      previewError.value = caught
    }
  }, 300)
}
watch([mode, start, count, listText], () => {
  skipDuplicates.value = false
  submitError.value = null
  runCheck()
})

const checking = computed(() => check.isPending.value)
const duplicates = computed(() =>
  preview.value ? [...preview.value.duplicatesInInput, ...preview.value.existing] : [],
)
const rangeLast = computed(() => {
  const first = Number(start.value)
  const n = Number(count.value)
  if (!Number.isInteger(first) || !Number.isInteger(n) || n < 1) return null
  return formatSerial(first + n - 1)
})
const canSubmit = computed(
  () =>
    Boolean(preview.value) &&
    !checking.value &&
    preview.value!.serials.length > 0 &&
    !preview.value!.invalid.length &&
    (!duplicates.value.length || skipDuplicates.value),
)

const err = (field: string) =>
  fieldError(submitError.value, field) || fieldError(previewError.value, field)
const formError = computed(() => {
  const problem = submitError.value
  if (!problem) return ''
  if (
    problem instanceof ServiceError &&
    problem.code === 'invalid' &&
    Object.keys(problem.fields).length
  )
    return ''
  return errorMessage(problem)
})

async function chooseFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  fileName.value = file.name
  listText.value = await file.text()
  if (fileInput.value) fileInput.value.value = ''
}

async function submit() {
  submitError.value = null
  if (!draft.value || !canSubmit.value) return
  try {
    result.value = await add.mutateAsync({
      ...draft.value,
      batch: batch.value,
      finish: finish.value,
      notes: notes.value.trim() || null,
      skipDuplicates: skipDuplicates.value,
    })
    emit('added', result.value)
  } catch (caught) {
    submitError.value = caught
  }
}

const finishOptions = CARD_FINISHES.map((value) => ({ value, label: value }))
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="result ? 'Cards added' : 'Add cards'"
    class="profiles-dialog ops-batch-dialog"
    :style="{ width: 'min(600px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <div v-if="result" class="ops-batch-result" role="status">
      <span class="icon-tile" aria-hidden="true"><i class="pi pi-check"></i></span>
      <p>
        <strong
          >Added {{ formatNumber(result.added) }} card{{ result.added === 1 ? '' : 's' }} to
          {{ result.batch }}.</strong
        >
        <small>{{ result.first }} – {{ result.last }}</small>
        <small v-if="result.skipped.length"
          >Skipped {{ formatNumber(result.skipped.length) }} duplicate{{
            result.skipped.length === 1 ? '' : 's'
          }}: {{ result.skipped.slice(0, 8).join(', ')
          }}{{ result.skipped.length > 8 ? '…' : '' }}</small
        >
      </p>
      <div class="profiles-dialog-actions">
        <Button class="kedak-action" icon="pi pi-check" label="Done" @click="visible = false" />
        <TextLink
          :to="{ name: 'ops-cards', query: { batch: result.batch } }"
          @click="visible = false"
          >View the batch</TextLink
        >
      </div>
    </div>

    <form v-else class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <div class="ops-tabs ops-batch-tabs" role="tablist" aria-label="How to add serials">
        <button
          type="button"
          role="tab"
          class="ops-tab"
          :class="{ 'is-active': mode === 'range' }"
          :aria-selected="mode === 'range'"
          @click="mode = 'range'"
        >
          Serial range
        </button>
        <button
          type="button"
          role="tab"
          class="ops-tab"
          :class="{ 'is-active': mode === 'list' }"
          :aria-selected="mode === 'list'"
          @click="mode = 'list'"
        >
          Paste or upload CSV
        </button>
      </div>

      <div v-if="mode === 'range'" class="ops-batch-range">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-start`"
              v-model="start"
              inputmode="numeric"
              autocomplete="off"
              :invalid="Boolean(err('start'))"
            />
            <label :for="`${id}-start`">Start number (after {{ SERIAL_PREFIX }})</label>
          </FloatLabel>
          <small v-if="err('start')" class="ops-field-error" role="alert">{{ err('start') }}</small>
        </div>
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-count`"
              v-model="count"
              inputmode="numeric"
              autocomplete="off"
              :invalid="Boolean(err('count'))"
            />
            <label :for="`${id}-count`">How many (max {{ MAX_BATCH }})</label>
          </FloatLabel>
          <small v-if="err('count')" class="ops-field-error" role="alert">{{ err('count') }}</small>
        </div>
        <p v-if="!err('start') && !err('count') && rangeLast" class="settings-note ops-batch-span">
          <code>{{ formatSerial(Number(start)) }}</code> to <code>{{ rangeLast }}</code>
        </p>
      </div>

      <div v-else class="ops-batch-list">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <Textarea
              :id="`${id}-serials`"
              v-model="listText"
              rows="6"
              auto-resize
              spellcheck="false"
              :invalid="Boolean(err('serials'))"
            />
            <label :for="`${id}-serials`">Serials, one per line (KD-NFC-000000)</label>
          </FloatLabel>
          <small v-if="err('serials')" class="ops-field-error" role="alert">{{
            err('serials')
          }}</small>
        </div>
        <div class="ops-batch-file">
          <label class="kedak-outline-action ops-batch-upload">
            <i class="pi pi-upload" aria-hidden="true"></i>
            <span>Upload CSV</span>
            <input
              ref="fileInput"
              type="file"
              accept=".csv,text/csv,text/plain"
              class="visually-hidden"
              @change="chooseFile"
            />
          </label>
          <small>{{
            fileName || 'First column = serial; a "serial" header line is ignored.'
          }}</small>
        </div>
      </div>

      <div class="ops-batch-check" aria-live="polite">
        <p v-if="checking" class="settings-note">
          <BarsLoader label="Checking" /> Checking serials…
        </p>
        <template v-else-if="preview">
          <ul class="ops-batch-counts">
            <li>
              <strong>{{ formatNumber(preview.serials.length) }}</strong> new
            </li>
            <li :class="{ 'is-warn': preview.existing.length }">
              <strong>{{ formatNumber(preview.existing.length) }}</strong> already in stock
            </li>
            <li v-if="mode === 'list'" :class="{ 'is-warn': preview.duplicatesInInput.length }">
              <strong>{{ formatNumber(preview.duplicatesInInput.length) }}</strong> repeated
            </li>
            <li v-if="mode === 'list'" :class="{ 'is-danger': preview.invalid.length }">
              <strong>{{ formatNumber(preview.invalid.length) }}</strong> invalid
            </li>
          </ul>
          <p v-if="preview.invalid.length" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span
              >Fix these lines:
              {{
                preview.invalid
                  .slice(0, 6)
                  .map((row) => `line ${row.line} “${row.value}”`)
                  .join(', ')
              }}{{ preview.invalid.length > 6 ? '…' : '' }}</span
            >
          </p>
          <label v-if="duplicates.length" class="people-check ops-batch-skip">
            <input v-model="skipDuplicates" type="checkbox" />
            <span
              ><strong
                >Skip {{ formatNumber(duplicates.length) }} duplicate{{
                  duplicates.length === 1 ? '' : 's'
                }}</strong
              ><small
                >{{ duplicates.slice(0, 6).join(', ')
                }}{{ duplicates.length > 6 ? '…' : '' }}</small
              ></span
            >
          </label>
        </template>
        <p v-else-if="previewError && !err('start') && !err('count')" class="upload-error">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i
          ><span>{{ errorMessage(previewError) }}</span>
        </p>
      </div>

      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-batch`"
            v-model="batch"
            maxlength="40"
            autocomplete="off"
            :invalid="Boolean(err('batch'))"
          />
          <label :for="`${id}-batch`">Batch name (e.g. Nov 2026 run)</label>
        </FloatLabel>
        <small v-if="err('batch')" class="ops-field-error" role="alert">{{ err('batch') }}</small>
      </div>
      <div class="people-field">
        <label :for="`${id}-finish`" class="people-label">Finish</label>
        <Select
          v-model="finish"
          :input-id="`${id}-finish`"
          :options="finishOptions"
          option-label="label"
          option-value="value"
          class="kedak-select"
        />
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea :id="`${id}-notes`" v-model="notes" rows="2" auto-resize maxlength="300" />
          <label :for="`${id}-notes`">Notes (optional)</label>
        </FloatLabel>
      </div>

      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <Button
          type="submit"
          class="kedak-action"
          icon="pi pi-plus"
          :label="
            preview?.serials.length
              ? `Add ${formatNumber(preview.serials.length)} card${preview.serials.length === 1 ? '' : 's'}`
              : 'Add cards'
          "
          :disabled="!canSubmit"
          :loading="add.isPending.value"
        />
        <button type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
