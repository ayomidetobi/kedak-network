<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import TextLink from '../../../../components/TextLink.vue'
import { errorMessage, fieldError, ServiceError } from '../../../../services/errors'
import { downloadFile } from '../../../../utils/clipboard'
import { confirmAction, formatNumber } from '../../../../utils/format'
import { useGenerateCards } from '../../queries/cards'
import { CARD_FINISHES, MAX_BATCH, withBom } from '../../services/cards'
import type { CardBatchResult, CardFinish } from '../../types'

/**
 * "Generate cards": the server creates N unclaimed cards with a random serial, an unguessable
 * tap URL and a single-use activation code each. The response holds the only copy of the URLs
 * and codes as a factory CSV (serial, finish, batch, tap_url, activation_code): it downloads
 * straight away and can be downloaded again until the dialog closes. After that only
 * "Regenerate secrets" on an unclaimed card can issue new ones.
 */
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ added: [result: CardBatchResult] }>()

const id = useId()
const count = ref('50')
const batch = ref('')
const finish = ref<CardFinish>('Black')
const notes = ref('')
const submitError = ref<unknown>(null)
const localError = ref('')
const result = ref<CardBatchResult | null>(null)
const downloads = ref(0)

const generate = useGenerateCards()

function defaultBatch(): string {
  return `${new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(new Date())} run`
}

watch(visible, (open) => {
  if (!open) return
  count.value = '50'
  batch.value = defaultBatch()
  finish.value = 'Black'
  notes.value = ''
  submitError.value = null
  localError.value = ''
  result.value = null
  downloads.value = 0
})

const countNumber = computed(() => Number(count.value))
const err = (field: string) =>
  (field === 'count' && localError.value) || fieldError(submitError.value, field)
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

function download() {
  if (!result.value) return
  downloadFile(result.value.filename, withBom(result.value.csv), 'text/csv;charset=utf-8')
  downloads.value += 1
}

async function submit() {
  submitError.value = null
  localError.value = ''
  const n = countNumber.value
  if (!Number.isInteger(n) || n < 1 || n > MAX_BATCH) {
    localError.value = `Generate between 1 and ${MAX_BATCH} cards.`
    return
  }
  try {
    result.value = await generate.mutateAsync({
      count: n,
      batch: batch.value,
      finish: finish.value,
      notes: notes.value.trim() || null,
    })
    emit('added', result.value)
    download()
  } catch (caught) {
    submitError.value = caught
  }
}

/** Closing loses the only copy of the secrets: ask when nothing was downloaded. */
function close() {
  if (
    result.value &&
    !downloads.value &&
    !confirmAction('Close without the factory file? The tap URLs and codes can’t be shown again.')
  )
    return
  visible.value = false
}

const finishOptions = CARD_FINISHES.map((value) => ({ value, label: value }))
</script>

<template>
  <Dialog
    :visible="visible"
    modal
    :header="result ? 'Cards generated' : 'Generate cards'"
    class="profiles-dialog ops-batch-dialog"
    :style="{ width: 'min(560px, calc(100vw - 32px))' }"
    :draggable="false"
    @update:visible="(open: boolean) => (open ? (visible = true) : close())"
  >
    <div v-if="result" class="ops-batch-result" role="status">
      <span class="icon-tile" aria-hidden="true"><i class="pi pi-check"></i></span>
      <p>
        <strong
          >Generated {{ formatNumber(result.added) }} {{ result.finish }} card{{
            result.added === 1 ? '' : 's'
          }}
          in {{ result.batch }}.</strong
        >
        <small>{{ result.filename }}</small>
      </p>
      <p class="settings-note ops-batch-warning">
        <i class="pi pi-lock" aria-hidden="true"></i>
        <span
          >This file is the only copy of the tap URLs and activation codes. Send it to the factory
          and keep it private. Kedak stores only scrambled versions, so they can’t be shown
          again.</span
        >
      </p>
      <div class="profiles-dialog-actions">
        <Button
          class="kedak-action"
          icon="pi pi-download"
          :label="downloads ? 'Download again' : 'Download factory CSV'"
          @click="download"
        />
        <TextLink :to="{ name: 'ops-cards', query: { batch: result.batch } }" @click="close"
          >View the batch</TextLink
        >
      </div>
    </div>

    <form v-else class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <p class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span
          >Kedak creates a random serial, a private tap URL and a one-time activation code for each
          card. You’ll get them once, as a CSV for the factory.</span
        >
      </p>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-count`"
            v-model="count"
            inputmode="numeric"
            autocomplete="off"
            :invalid="Boolean(err('count'))"
          />
          <label :for="`${id}-count`">How many cards (1–{{ MAX_BATCH }})</label>
        </FloatLabel>
        <small v-if="err('count')" class="ops-field-error" role="alert">{{ err('count') }}</small>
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
            Number.isInteger(countNumber) && countNumber > 0
              ? `Generate ${formatNumber(countNumber)} card${countNumber === 1 ? '' : 's'}`
              : 'Generate cards'
          "
          :loading="generate.isPending.value"
        />
        <button type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
