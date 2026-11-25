<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import { useImportContacts } from '../../../queries/contacts'
import {
  CSV_MAX_ROWS,
  previewContactsImport,
  toCsv,
  type ContactImportPreview,
} from '../../../services/contacts'
import { errorMessage } from '../../../services/errors'
import { downloadFile } from '../../../utils/clipboard'

/**
 * Import contacts from a CSV file: choose a file, check the preview (each row is validated and
 * duplicates by email are skipped), then import the ready rows.
 */
const emit = defineEmits<{ close: [] }>()
const toast = useToast()
const importContacts = useImportContacts()

const fileName = ref('')
const reading = ref(false)
const preview = ref<ContactImportPreview | null>(null)
const error = ref<unknown>(null)
const input = ref<HTMLInputElement | null>(null)

const ready = computed(
  () =>
    preview.value?.rows.filter((row) => !row.duplicate && !Object.keys(row.errors).length) ?? [],
)
const invalid = computed(
  () => preview.value?.rows.filter((row) => Object.keys(row.errors).length) ?? [],
)
const duplicates = computed(
  () => preview.value?.rows.filter((row) => row.duplicate && !Object.keys(row.errors).length) ?? [],
)
const shown = computed(() => preview.value?.rows.slice(0, 50) ?? [])

async function choose(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  fileName.value = file.name
  error.value = null
  preview.value = null
  reading.value = true
  try {
    preview.value = await previewContactsImport(file)
  } catch (problem) {
    error.value = problem
  } finally {
    reading.value = false
    if (input.value) input.value.value = ''
  }
}

function downloadTemplate() {
  const csv = toCsv([
    ['Name', 'Email', 'Phone', 'Company', 'Job title', 'Website', 'Location', 'Tags', 'Favourite'],
    [
      'Marta Silva',
      'marta@example.com',
      '+351 912 000 000',
      'Farfetch',
      'Product Lead',
      'https://example.com',
      'Lisbon',
      'Client; Web Summit',
      'yes',
    ],
  ])
  downloadFile('kedak-contacts-template.csv', `\uFEFF${csv}`, 'text/csv;charset=utf-8')
}

function rowStatus(row: ContactImportPreview['rows'][number]) {
  const problems = Object.values(row.errors)
  if (problems.length) return { tone: 'is-error', text: problems.join(' ') }
  if (row.duplicate) return { tone: 'is-skip', text: 'Already in your contacts: skipped' }
  return { tone: 'is-ok', text: 'Ready' }
}

async function runImport() {
  if (!preview.value || !ready.value.length) return
  try {
    const result = await importContacts.mutateAsync(preview.value.rows)
    toast.add({
      severity: 'success',
      summary: `${result.created} contact${result.created === 1 ? '' : 's'} imported`,
      detail: result.tagsCreated
        ? `${result.tagsCreated} new tag${result.tagsCreated === 1 ? '' : 's'} created.`
        : undefined,
      life: 2400,
    })
    emit('close')
  } catch (problem) {
    error.value = problem
  }
}
</script>

<template>
  <section class="info-card ops-panel conn-import" aria-labelledby="import-title">
    <div class="connect-card-head">
      <h2 id="import-title">Import contacts from CSV</h2>
      <button
        type="button"
        class="ops-icon-button"
        aria-label="Close import"
        @click="emit('close')"
      >
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
    </div>
    <p class="settings-note">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>
        The first row must be column names. <strong>Name</strong> is required; Email, Phone,
        Company, Job title, Website, Location, Tags (separated by ;) and Favourite are optional. Up
        to {{ CSV_MAX_ROWS.toLocaleString('en-GB') }} rows and 2 MB.
      </span>
    </p>
    <div class="conn-import-pick">
      <input
        id="contacts-import-file"
        ref="input"
        type="file"
        accept=".csv,text/csv"
        class="visually-hidden"
        @change="choose"
      />
      <label for="contacts-import-file" class="conn-file-button" :class="{ 'is-loading': reading }">
        <i class="pi pi-upload" aria-hidden="true"></i>
        {{ fileName ? 'Choose another file' : 'Choose CSV file' }}
      </label>
      <span v-if="fileName" class="conn-muted">{{ fileName }}</span>
      <button type="button" class="conn-link-button" @click="downloadTemplate">
        <i class="pi pi-download" aria-hidden="true"></i> Download a template
      </button>
    </div>

    <p v-if="error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(error) }}
    </p>
    <p v-if="preview?.problem" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ preview.problem }}
    </p>

    <template v-if="preview && preview.rows.length">
      <ul class="conn-import-summary" aria-label="Import summary">
        <li class="settings-badge is-ok">
          <i class="pi pi-check" aria-hidden="true"></i> {{ ready.length }} ready
        </li>
        <li v-if="invalid.length" class="settings-badge conn-badge-error">
          <i class="pi pi-times" aria-hidden="true"></i> {{ invalid.length }} with problems
        </li>
        <li v-if="duplicates.length" class="settings-badge is-warn">
          {{ duplicates.length }} duplicate{{ duplicates.length === 1 ? '' : 's' }}
        </li>
      </ul>
      <p v-if="preview.unknownColumns.length" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Ignored columns: {{ preview.unknownColumns.join(', ') }}.</span>
      </p>
      <p v-if="preview.truncated" class="settings-note">
        <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
        <span>{{ preview.truncated }} rows past the first {{ CSV_MAX_ROWS }} were left out.</span>
      </p>
      <div class="conn-table-scroll">
        <table class="conn-table conn-import-table">
          <caption class="visually-hidden">
            Rows found in
            {{
              fileName
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Company</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in shown" :key="row.line">
              <td class="conn-num">{{ row.line }}</td>
              <td>{{ row.input.fullName || '—' }}</td>
              <td>{{ row.input.email || '—' }}</td>
              <td>{{ row.input.company || '—' }}</td>
              <td>
                <span class="conn-import-status" :class="rowStatus(row).tone">{{
                  rowStatus(row).text
                }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="preview.rows.length > shown.length" class="conn-muted">
        And {{ preview.rows.length - shown.length }} more rows.
      </p>
      <div class="conn-row-actions">
        <Button
          class="kedak-action conn-auto-button"
          icon="pi pi-file-import"
          :label="`Import ${ready.length} contact${ready.length === 1 ? '' : 's'}`"
          :disabled="!ready.length"
          :loading="importContacts.isPending.value"
          @click="runImport"
        />
        <ActionButton kind="cancel" @click="emit('close')" />
      </div>
    </template>
  </section>
</template>
