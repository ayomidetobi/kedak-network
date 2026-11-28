<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import {
  useOpsLegalCompany,
  useOpsLegalPage,
  useUpdateOpsLegalCompany,
  useUpdateOpsLegalPage,
} from '../../../queries/legal'
import { errorMessage, fieldError } from '../../../services/errors'
import { LEGAL_PAGES, type Company, type LegalSlug } from '../../../services/legal'
import { confirmAction, formatDateTime } from '../../../utils/format'
import LegalPreviewCard from '../components/legal/LegalPreviewCard.vue'

/**
 * Legal pages & company details (/ops/legal). Ops can read; only admins see the edit controls
 * (the API enforces it). Company details are shared with the Kedak shop and fill the
 * {company_name}-style tokens on every page. Public pages are cached for an hour; this browser
 * sees a change at once.
 */
type Tab = 'company' | (typeof LEGAL_PAGES)[number]['page']
const route = useRoute()
const router = useRouter()
const toast = useToast()

const tabs = [
  { key: 'company' as Tab, label: 'Company details', icon: 'pi pi-briefcase' },
  ...LEGAL_PAGES.map((item) => ({ key: item.page as Tab, label: item.label, icon: item.icon })),
]
const activeTab = computed<Tab>(() => {
  const tab = String(route.query.tab ?? '')
  return LEGAL_PAGES.some((item) => item.page === tab) ? tab : 'company'
})
const activeSlug = computed<LegalSlug | null>(
  () => LEGAL_PAGES.find((item) => item.page === activeTab.value)?.slug ?? null,
)
const activePublicPage = computed(() => LEGAL_PAGES.find((item) => item.page === activeTab.value))

const companyQuery = useOpsLegalCompany()
const pageQuery = useOpsLegalPage(activeSlug)
const company = computed(() => companyQuery.data.value ?? null)
const page = computed(() =>
  pageQuery.data.value?.slug === activeSlug.value ? (pageQuery.data.value ?? null) : null,
)
const canEdit = computed(() => company.value?.canEdit ?? false)

const editing = ref(false)
const dirty = ref(false)
function selectTab(tab: Tab) {
  if (tab === activeTab.value) return
  if (editing.value && dirty.value && !confirmAction('Discard your unsaved changes?')) return
  editing.value = false
  void router.replace({ query: tab === 'company' ? {} : { tab } })
}
watch(activeTab, () => (editing.value = false))

// --- Company -----------------------------------------------------------------------------------
const companyFields: Array<{
  key: keyof Company
  label: string
  type?: string
  multiline?: boolean
}> = [
  { key: 'companyName', label: 'Registered company name' },
  { key: 'registeredIn', label: 'Registered in (state, country)' },
  { key: 'companyNumber', label: 'Entity ID' },
  { key: 'registeredAddress', label: 'Registered address', multiline: true },
  { key: 'operationalAddress', label: 'Postal address (operations)', multiline: true },
  { key: 'euRepresentative', label: 'EU representative (GDPR Article 27)' },
  { key: 'contactEmail', label: 'Support email', type: 'email' },
  { key: 'privacyEmail', label: 'Privacy email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel' },
]
const companyForm = reactive<Company>({
  companyName: '',
  companyNumber: '',
  registeredAddress: '',
  registeredIn: '',
  operationalAddress: '',
  euRepresentative: '',
  contactEmail: '',
  privacyEmail: '',
  phone: '',
})
const formError = ref('')
const saveCompany = useUpdateOpsLegalCompany()
const saveError = ref<unknown>(null)

function startEditCompany() {
  if (!company.value) return
  for (const field of companyFields) companyForm[field.key] = company.value[field.key] ?? ''
  formError.value = ''
  saveError.value = null
  dirty.value = false
  editing.value = true
}

async function submitCompany() {
  formError.value = ''
  saveError.value = null
  try {
    await saveCompany.mutateAsync({ ...companyForm })
    editing.value = false
    toast.add({
      severity: 'success',
      summary: 'Company details saved',
      detail: 'Every legal page uses them now.',
      life: 2600,
    })
  } catch (error) {
    saveError.value = error
    formError.value = errorMessage(error, 'The company details couldn’t be saved.')
  }
}

// --- Page --------------------------------------------------------------------------------------
interface SectionDraft {
  key: number
  id: string
  heading: string
  paragraphs: string
  bullets: string
}
let nextKey = 1
const pageForm = reactive<{ title: string; summary: string; sections: SectionDraft[] }>({
  title: '',
  summary: '',
  sections: [],
})
const savePage = useUpdateOpsLegalPage()

function startEditPage() {
  if (!page.value) return
  pageForm.title = page.value.title
  pageForm.summary = page.value.summary
  pageForm.sections = page.value.sections.map((section) => ({
    key: nextKey++,
    id: section.id,
    heading: section.heading,
    paragraphs: (section.paragraphs ?? []).join('\n\n'),
    bullets: (section.bullets ?? []).join('\n'),
  }))
  formError.value = ''
  dirty.value = false
  editing.value = true
}

function addSection() {
  pageForm.sections.push({ key: nextKey++, id: '', heading: '', paragraphs: '', bullets: '' })
  dirty.value = true
}
function removeSection(index: number) {
  if (!confirmAction('Remove this section?')) return
  pageForm.sections.splice(index, 1)
  dirty.value = true
}
function moveSection(index: number, step: -1 | 1) {
  const target = index + step
  if (target < 0 || target >= pageForm.sections.length) return
  const [section] = pageForm.sections.splice(index, 1)
  pageForm.sections.splice(target, 0, section!)
  dirty.value = true
}

async function submitPage() {
  const slug = activeSlug.value
  if (!slug) return
  formError.value = ''
  const empty = pageForm.sections.findIndex(
    (section) => !section.heading.trim() || (!section.paragraphs.trim() && !section.bullets.trim()),
  )
  if (empty >= 0) {
    formError.value = `Section ${empty + 1} needs a heading and at least one paragraph or bullet.`
    return
  }
  try {
    await savePage.mutateAsync({
      slug,
      input: {
        title: pageForm.title,
        summary: pageForm.summary,
        sections: pageForm.sections.map((section) => ({
          id: section.id || undefined,
          heading: section.heading,
          paragraphs: section.paragraphs
            .split(/\n\s*\n/)
            .map((text) => text.replace(/\s*\n\s*/g, ' ').trim())
            .filter(Boolean),
          bullets: section.bullets
            .split('\n')
            .map((text) => text.replace(/^[-•*]\s*/, '').trim())
            .filter(Boolean),
        })),
      },
    })
    editing.value = false
    toast.add({
      severity: 'success',
      summary: 'Page published',
      detail: 'Visitors see it within the hour (straight away in this browser).',
      life: 3200,
    })
  } catch (error) {
    formError.value = errorMessage(error, 'The page couldn’t be saved.')
  }
}

function cancelEdit() {
  if (dirty.value && !confirmAction('Discard your unsaved changes?')) return
  editing.value = false
}

const copied = ref('')
async function copyToken(token: string) {
  try {
    await navigator.clipboard.writeText(token)
    copied.value = token
    setTimeout(() => (copied.value = ''), 1500)
  } catch {
    copied.value = ''
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-legal">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / LEGAL"
      title="Legal pages."
      intro="The terms, policies and legal notice shown on the Kedak Connect website, and the company details they use. Admins edit; every change is recorded in the audit log."
    />

    <p v-if="companyQuery.isError.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
      <span>{{ errorMessage(companyQuery.error.value, 'The legal pages couldn’t load.') }}</span>
    </p>

    <template v-else>
      <div class="ops-tabs" role="tablist" aria-label="Legal pages">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="ops-tab"
          :class="{ 'is-active': activeTab === tab.key }"
          :aria-selected="activeTab === tab.key"
          @click="selectTab(tab.key)"
        >
          <i :class="tab.icon" aria-hidden="true"></i>
          {{ tab.label }}
        </button>
      </div>

      <p v-if="company && !canEdit" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        You can read these pages. Only an administrator can change them.
      </p>

      <!-- Company -->
      <div v-if="activeTab === 'company'" class="order-layout">
        <div class="order-primary">
          <section v-if="!editing" class="info-card ops-panel" :aria-busy="!company || undefined">
            <div class="ops-panel-head">
              <h2>Company details</h2>
              <ActionButton v-if="canEdit" kind="edit" compact @click="startEditCompany" />
            </div>
            <dl class="ops-facts ops-company-facts">
              <div v-for="field in companyFields" :key="field.key">
                <dt>{{ field.label }}</dt>
                <dd :class="{ 'is-missing': company && !company[field.key] }">
                  <SkeletonText v-if="!company" :width="field.multiline ? '14rem' : '9rem'" />
                  <template v-else>{{ company[field.key] || 'Not set' }}</template>
                </dd>
              </div>
            </dl>
            <p class="ops-panel-meta">
              <SkeletonText v-if="!company" width="14rem" />
              <template v-else-if="company.updatedAt">
                Last changed {{ formatDateTime(company.updatedAt) }}
                <template v-if="company.updatedBy"> by {{ company.updatedBy }}</template>
              </template>
            </p>
          </section>

          <form
            v-else
            class="info-card ops-panel ops-form"
            novalidate
            @submit.prevent="submitCompany"
            @input="dirty = true"
          >
            <h2>Edit company details</h2>
            <div v-for="field in companyFields" :key="field.key" class="ops-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <Textarea
                  v-if="field.multiline"
                  :id="`company-${field.key}`"
                  v-model="companyForm[field.key]"
                  rows="2"
                  auto-resize
                  :invalid="Boolean(fieldError(saveError, field.key))"
                />
                <InputText
                  v-else
                  :id="`company-${field.key}`"
                  v-model="companyForm[field.key]"
                  :type="field.type ?? 'text'"
                  :invalid="Boolean(fieldError(saveError, field.key))"
                />
                <label :for="`company-${field.key}`">{{ field.label }}</label>
              </FloatLabel>
              <small v-if="fieldError(saveError, field.key)" class="ops-field-error">{{
                fieldError(saveError, field.key)
              }}</small>
            </div>
            <p v-if="formError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ formError }}</span>
            </p>
            <div class="ops-form-actions">
              <ActionButton
                kind="save"
                label="Save changes"
                :loading="saveCompany.isPending.value"
              />
              <ActionButton
                kind="cancel"
                type="button"
                :disabled="saveCompany.isPending.value"
                @click="cancelEdit"
              />
            </div>
          </form>
        </div>
        <aside class="order-secondary">
          <section class="notice-card">
            <h2><i class="pi pi-link" aria-hidden="true"></i> Where this appears</h2>
            <p>
              These details fill the company placeholders on every legal page, and on the Kedak
              shop’s policies too, so they update everywhere when you save.
            </p>
          </section>
        </aside>
      </div>

      <!-- Page -->
      <div v-else class="order-layout">
        <div class="order-primary">
          <p v-if="pageQuery.isError.value" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
            <span>{{ errorMessage(pageQuery.error.value, 'This page couldn’t load.') }}</span>
          </p>

          <LegalPreviewCard
            v-else-if="!page || !editing"
            :page="page"
            :loading="!page"
            :can-edit="canEdit"
            @edit="startEditPage"
          />

          <form
            v-else
            class="info-card ops-panel ops-form"
            novalidate
            @submit.prevent="submitPage"
            @input="dirty = true"
          >
            <h2>Edit {{ page.title.toLowerCase() }}</h2>
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText id="legal-title" v-model="pageForm.title" maxlength="200" />
              <label for="legal-title">Title</label>
            </FloatLabel>
            <FloatLabel class="checkout-float-label" variant="in">
              <Textarea
                id="legal-summary"
                v-model="pageForm.summary"
                rows="3"
                auto-resize
                maxlength="1000"
              />
              <label for="legal-summary">Summary (shown at the top)</label>
            </FloatLabel>

            <div
              v-for="(section, index) in pageForm.sections"
              :key="section.key"
              class="ops-section-editor"
            >
              <div class="ops-section-editor-head">
                <span class="ops-section-number">Section {{ index + 1 }}</span>
                <div class="ops-section-tools">
                  <button
                    type="button"
                    :disabled="index === 0"
                    aria-label="Move section up"
                    @click="moveSection(index, -1)"
                  >
                    <i class="pi pi-arrow-up" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    :disabled="index === pageForm.sections.length - 1"
                    aria-label="Move section down"
                    @click="moveSection(index, 1)"
                  >
                    <i class="pi pi-arrow-down" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="is-danger"
                    :disabled="pageForm.sections.length === 1"
                    aria-label="Remove section"
                    @click="removeSection(index)"
                  >
                    <i class="pi pi-trash" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  :id="`section-heading-${section.key}`"
                  v-model="section.heading"
                  maxlength="200"
                />
                <label :for="`section-heading-${section.key}`">Heading</label>
              </FloatLabel>
              <FloatLabel class="checkout-float-label" variant="in">
                <Textarea
                  :id="`section-paragraphs-${section.key}`"
                  v-model="section.paragraphs"
                  rows="3"
                  auto-resize
                />
                <label :for="`section-paragraphs-${section.key}`"
                  >Paragraphs (blank line between paragraphs)</label
                >
              </FloatLabel>
              <FloatLabel class="checkout-float-label" variant="in">
                <Textarea
                  :id="`section-bullets-${section.key}`"
                  v-model="section.bullets"
                  rows="2"
                  auto-resize
                />
                <label :for="`section-bullets-${section.key}`"
                  >Bullet points (one per line, optional)</label
                >
              </FloatLabel>
            </div>

            <Button
              type="button"
              class="kedak-outline-action ops-add-section"
              severity="secondary"
              outlined
              icon="pi pi-plus"
              label="Add section"
              @click="addSection"
            />
            <p v-if="formError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ formError }}</span>
            </p>
            <div class="ops-form-actions">
              <ActionButton
                kind="save"
                label="Publish changes"
                :loading="savePage.isPending.value"
              />
              <ActionButton
                kind="cancel"
                type="button"
                :disabled="savePage.isPending.value"
                @click="cancelEdit"
              />
            </div>
          </form>
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel">
            <h2>Details</h2>
            <div class="summary-row">
              <span>Status</span>
              <strong>
                <SkeletonText v-if="!page" width="4rem" />
                <template v-else>{{ page.customised ? 'Edited' : 'Default text' }}</template>
              </strong>
            </div>
            <div class="summary-row">
              <span>Last updated</span>
              <strong>
                <SkeletonText v-if="!page" width="6rem" />
                <template v-else>{{ formatDateTime(page.lastUpdated) }}</template>
              </strong>
            </div>
            <div class="summary-row">
              <span>Updated by</span>
              <strong>
                <SkeletonText v-if="!page" width="6rem" />
                <template v-else>{{ page.updatedBy ?? '—' }}</template>
              </strong>
            </div>
            <RouterLink
              v-if="activePublicPage"
              :to="{ name: 'legal', params: { page: activePublicPage.page } }"
              class="text-link ops-public-link"
              target="_blank"
            >
              View the public page <i class="pi pi-external-link" aria-hidden="true"></i>
            </RouterLink>
          </section>
          <section v-if="page" class="notice-card ops-tokens">
            <h2><i class="pi pi-briefcase" aria-hidden="true"></i> Company placeholders</h2>
            <p>These are replaced with the company details when the page is published.</p>
            <ul>
              <li v-for="item in page.tokens" :key="item.token">
                <button
                  type="button"
                  class="ops-token"
                  :title="`Copy ${item.token}`"
                  @click="copyToken(item.token)"
                >
                  {{ copied === item.token ? 'Copied' : item.token }}
                </button>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
