<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  RouterLink,
  useRoute,
  useRouter,
} from 'vue-router'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import FeatureGate from '../../../features/FeatureGate.vue'
import type { FeatureKey } from '../../../features/catalog'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useProfile, useProfileTeamDirectory, useUpdateProfile } from '../../../queries/profiles'
import { errorMessage, ServiceError } from '../../../services/errors'
import type { Profile, ProfileInput } from '../../../types/network'
import { confirmAction, formatRelative } from '../../../utils/format'
import BrandingTab from '../components/editor/BrandingTab.vue'
import CompanyTab from '../components/editor/CompanyTab.vue'
import DetailsTab from '../components/editor/DetailsTab.vue'
import LeadCaptureTab from '../components/editor/LeadCaptureTab.vue'
import LinksTab from '../components/editor/LinksTab.vue'
import MediaTab from '../components/editor/MediaTab.vue'
import TeamTab from '../components/editor/TeamTab.vue'
import ProfilePreview from '../components/ProfilePreview.vue'
import { EDITOR_TABS, fieldTab, isEditorTab, type EditorTab } from '../utils'

/**
 * Profile editor: tabs (kept in ?tab=) edit a local draft; the live phone preview shows the
 * draft. Save sends one PATCH; leaving with unsaved changes asks first.
 */
const route = useRoute()
const router = useRouter()
/** Tabs that need a plan feature (the rest are on every plan). Branding gates its own paid parts. */
const TAB_FEATURES: Partial<Record<string, FeatureKey>> = {
  media: 'profile.media',
}
const toast = useToast()

const profileId = computed(() => String(route.params.id ?? ''))
const query = useProfile(profileId)
const update = useUpdateProfile()

const tab = computed<EditorTab>(() => (isEditorTab(route.query.tab) ? route.query.tab : 'details'))
function selectTab(value: EditorTab) {
  if (value === tab.value) return
  void router.replace({ query: { ...route.query, tab: value === 'details' ? undefined : value } })
}
function onTabKey(event: KeyboardEvent, index: number) {
  const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!delta) return
  const next = EDITOR_TABS[(index + delta + EDITOR_TABS.length) % EDITOR_TABS.length]!
  selectTab(next.value)
  document.getElementById(`profiles-tab-${next.value}`)?.focus()
}

const TAB_COMPONENTS = {
  details: DetailsTab,
  branding: BrandingTab,
  links: LinksTab,
  media: MediaTab,
  'lead-capture': LeadCaptureTab,
  company: CompanyTab,
  team: TeamTab,
} as const

// --- Draft -------------------------------------------------------------------------------
const saved = ref<Profile | null>(null)
const draft = ref<Profile | null>(null)
const errors = reactive<Record<string, string>>({})
const formError = ref('')

function snapshot(profile: Profile) {
  return JSON.stringify(profile)
}
function load(profile: Profile) {
  saved.value = JSON.parse(snapshot(profile)) as Profile
  draft.value = JSON.parse(snapshot(profile)) as Profile
  Object.keys(errors).forEach((key) => delete errors[key])
  formError.value = ''
}

const dirty = computed(() =>
  Boolean(draft.value && saved.value && snapshot(draft.value) !== snapshot(saved.value)),
)

watch(
  () => query.data.value,
  (profile) => {
    if (!profile) return
    if (!draft.value || draft.value.id !== profile.id || !dirty.value) load(profile)
  },
  { immediate: true },
)

/** Fields this page owns; publish, primary and search visibility are changed elsewhere. */
function patchFrom(profile: Profile, before: Profile): ProfileInput {
  const patch: ProfileInput & Partial<Profile> = { ...profile }
  for (const key of [
    'id',
    'createdAt',
    'updatedAt',
    'isPrimary',
    'isPublished',
    'discoverable',
  ] as const) {
    delete patch[key]
  }
  if (profile.slug === before.slug) delete patch.slug
  return patch
}

async function save() {
  if (!draft.value || !saved.value) return
  Object.keys(errors).forEach((key) => delete errors[key])
  formError.value = ''
  try {
    const result = await update.mutateAsync({
      id: draft.value.id,
      patch: patchFrom(draft.value, saved.value),
    })
    load(result)
    toast.add({
      severity: 'success',
      summary: 'Profile saved',
      detail: 'Your public page is up to date.',
      life: 2400,
    })
  } catch (error) {
    formError.value = errorMessage(error)
    if (error instanceof ServiceError) {
      Object.assign(errors, error.fields)
      const keys = Object.keys(error.fields)
      if (keys.length && !keys.some((key) => fieldTab(key) === tab.value))
        selectTab(fieldTab(keys[0]!))
    }
  }
}

function discard() {
  if (!saved.value) return
  if (!confirmAction('Discard your unsaved changes?')) return
  load(saved.value)
}

const publishing = ref(false)
async function publish() {
  if (!draft.value) return
  publishing.value = true
  try {
    const result = await update.mutateAsync({ id: draft.value.id, patch: { isPublished: true } })
    if (saved.value) saved.value.isPublished = result.isPublished
    draft.value.isPublished = result.isPublished
    toast.add({ severity: 'success', summary: 'Profile published', life: 2400 })
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Couldn’t publish',
      detail: errorMessage(error),
      life: 4000,
    })
  } finally {
    publishing.value = false
  }
}

// --- Leaving with unsaved changes --------------------------------------------------------
const LEAVE_MESSAGE = 'You have unsaved changes. Leave without saving?'
onBeforeRouteLeave(() => !dirty.value || confirmAction(LEAVE_MESSAGE))
onBeforeRouteUpdate((to, from) => {
  if (to.params.id !== from.params.id && dirty.value) return confirmAction(LEAVE_MESSAGE)
  return true
})
function beforeUnload(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))

// --- Preview -----------------------------------------------------------------------------
const previewOpen = ref(false)
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && previewOpen.value) previewOpen.value = false
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const teamDirectory = useProfileTeamDirectory(() => Boolean(draft.value?.showTeam))
const previewTeam = computed(() => {
  const data = teamDirectory.data.value
  if (!data?.team) return null
  return {
    name: data.team.name,
    members: data.members
      .filter((member) => member.status === 'active')
      .map(({ id, fullName, jobTitle, photoUrl }) => ({ id, fullName, jobTitle, photoUrl })),
  }
})

const loading = computed(() => query.isPending.value)
const title = computed(() =>
  saved.value ? `${saved.value.fullName || 'Your profile'}.` : 'Edit profile.',
)
const eyebrow = computed(
  () => `KEDAK CONNECT / PROFILES / ${(saved.value?.label ?? 'EDIT').toUpperCase()}`,
)
const currentTabLabel = computed(
  () => EDITOR_TABS.find((item) => item.value === tab.value)?.label ?? '',
)
</script>

<template>
  <main class="journey-main ops-main connect-page profiles-editor-page">
    <PageHeader
      :eyebrow="eyebrow"
      :title="title"
      intro="Edit your details, links and look. The preview updates as you type."
    >
      <template #below>
        <div class="profiles-editor-meta">
          <template v-if="saved">
            <span class="settings-badge">{{ saved.label }}</span>
            <span v-if="saved.isPrimary" class="settings-badge is-ok"
              ><i class="pi pi-star-fill" aria-hidden="true"></i> Primary</span
            >
            <span class="settings-badge" :class="saved.isPublished ? 'is-ok' : 'is-warn'">
              {{ saved.isPublished ? 'Published' : 'Unpublished' }}
            </span>
            <small class="profiles-hint">Updated {{ formatRelative(saved.updatedAt) }}</small>
          </template>
          <template v-else-if="loading">
            <span class="settings-badge"><SkeletonText width="3rem" /></span>
            <span class="settings-badge"><SkeletonText width="4.5rem" /></span>
          </template>
        </div>
        <p v-if="saved" class="settings-note profiles-visibility-line">
          <i class="pi pi-search" aria-hidden="true"></i>
          <span>
            Search visibility: <strong>{{ saved.discoverable ? 'On' : 'Off' }}</strong> ·
            <RouterLink :to="{ name: 'privacy' }" class="profiles-inline-link">Change</RouterLink>
          </span>
        </p>
      </template>
      <template v-if="saved" #actions>
        <Button
          as="router-link"
          :to="{ name: 'public-profile', params: { slug: saved.slug } }"
          target="_blank"
          class="kedak-action"
          icon="pi pi-external-link"
          label="View public page"
        />
        <TextLink :to="{ name: 'profiles' }" direction="back">All profiles</TextLink>
      </template>
    </PageHeader>

    <NoticePanel
      v-if="query.error.value"
      :title="
        query.error.value instanceof ServiceError && query.error.value.code === 'not_found'
          ? 'This profile doesn’t exist.'
          : 'This profile couldn’t load.'
      "
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(query.error.value) }}
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'profiles' }"
          class="kedak-action"
          label="Back to my profiles"
        />
      </template>
    </NoticePanel>

    <template v-else>
      <NoticePanel
        v-if="saved?.staffHolds?.publish"
        title="Kedak unpublished this profile."
        icon="pi pi-lock"
        tone="warning"
      >
        Reason: {{ saved.staffHolds.publish.reason }}. Its link shows “not available”, and only
        Kedak can publish it again. Questions? Contact Kedak support.
      </NoticePanel>
      <NoticePanel
        v-else-if="saved && !saved.isPublished"
        title="This profile is unpublished."
        icon="pi pi-eye-slash"
      >
        Its link shows “not available” until you publish it.
        <template #actions>
          <Button
            class="kedak-action"
            icon="pi pi-eye"
            label="Publish now"
            :loading="publishing"
            @click="publish"
          />
        </template>
      </NoticePanel>

      <div class="ops-tabs profiles-tabs" role="tablist" aria-label="Profile sections">
        <button
          v-for="(item, index) in EDITOR_TABS"
          :id="`profiles-tab-${item.value}`"
          :key="item.value"
          type="button"
          role="tab"
          class="ops-tab"
          :class="{ 'is-active': tab === item.value }"
          :aria-selected="tab === item.value"
          :tabindex="tab === item.value ? 0 : -1"
          aria-controls="profiles-tab-panel"
          @click="selectTab(item.value)"
          @keydown="onTabKey($event, index)"
        >
          <i :class="item.icon" aria-hidden="true"></i> {{ item.label }}
          <span
            v-if="Object.keys(errors).some((key) => fieldTab(key) === item.value)"
            class="profiles-tab-dot"
            aria-label="has errors"
          ></span>
        </button>
      </div>

      <div class="profiles-editor-layout">
        <div
          id="profiles-tab-panel"
          class="profiles-editor-form"
          role="tabpanel"
          :aria-labelledby="`profiles-tab-${tab}`"
        >
          <FeatureGate v-if="draft && TAB_FEATURES[tab]" :feature="TAB_FEATURES[tab]!">
            <component
              :is="TAB_COMPONENTS[tab]"
              v-model="draft"
              :errors="errors"
              :saved-slug="saved?.slug ?? ''"
            />
          </FeatureGate>
          <component
            :is="TAB_COMPONENTS[tab]"
            v-else-if="draft"
            v-model="draft"
            :errors="errors"
            :saved-slug="saved?.slug ?? ''"
          />
          <section v-else class="info-card ops-panel" aria-busy="true">
            <h2>{{ currentTabLabel }}</h2>
            <div class="profiles-form-grid">
              <Skeleton v-for="n in 6" :key="n" height="52px" border-radius="8px" />
            </div>
          </section>
        </div>

        <aside
          class="profiles-editor-preview"
          :class="{ 'is-open': previewOpen }"
          aria-label="Live preview"
        >
          <div class="profiles-preview-head">
            <strong>Live preview</strong>
            <button
              type="button"
              class="profiles-icon-button profiles-preview-close"
              aria-label="Close preview"
              @click="previewOpen = false"
            >
              <i class="pi pi-times" aria-hidden="true"></i>
            </button>
          </div>
          <div class="profiles-phone" inert>
            <div class="profiles-phone-screen">
              <ProfilePreview :profile="draft" :loading="loading" :team="previewTeam" phone />
            </div>
          </div>
          <small v-if="dirty" class="profiles-hint profiles-preview-note"
            >Showing unsaved changes.</small
          >
        </aside>
      </div>

      <button
        v-if="draft"
        type="button"
        class="profiles-preview-toggle"
        :class="{ 'is-raised': dirty }"
        :aria-expanded="previewOpen"
        @click="previewOpen = true"
      >
        <i class="pi pi-mobile" aria-hidden="true"></i> Preview
      </button>

      <div v-if="dirty" class="profiles-save-bar" role="region" aria-label="Unsaved changes">
        <div class="profiles-save-copy">
          <strong>Unsaved changes</strong>
          <p v-if="formError" class="profiles-save-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ formError }}
          </p>
          <small v-else>Save to update your public page.</small>
        </div>
        <div class="profiles-save-actions">
          <ActionButton
            kind="cancel"
            label="Discard"
            :disabled="update.isPending.value"
            @click="discard"
          />
          <ActionButton
            kind="save"
            type="button"
            :loading="update.isPending.value && !publishing"
            @click="save"
          />
        </div>
      </div>
    </template>
  </main>
</template>
