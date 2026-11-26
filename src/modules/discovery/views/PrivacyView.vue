<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import { useUpdatePrivacy } from '../../../queries/discovery'
import { useProfiles } from '../../../queries/profiles'
import { previewPersonFor } from '../../../services/discovery'
import { errorMessage } from '../../../services/errors'
import ExternalTextLink from '../components/ExternalTextLink.vue'
import PersonCard from '../components/PersonCard.vue'
import ProfileLinkCard from '../components/ProfileLinkCard.vue'
import PublicFieldsList from '../components/PublicFieldsList.vue'
import VisibilityEffects from '../components/VisibilityEffects.vue'
import VisibilitySwitch from '../components/VisibilitySwitch.vue'

/**
 * Privacy & discovery: search visibility (discoverable), the profile link (username and
 * Published), what's public, and a preview of the search card. The selected profile lives in
 * ?profile= so the page can be linked to directly.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const profiles = useProfiles()
const privacy = useUpdatePrivacy()

const sorted = computed(() =>
  [...(profiles.data.value ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
)
const selectedId = computed({
  get: () => {
    const wanted = typeof route.query.profile === 'string' ? route.query.profile : ''
    return sorted.value.find((profile) => profile.id === wanted)?.id ?? sorted.value[0]?.id ?? ''
  },
  set: (id: string) => void router.replace({ query: { ...route.query, profile: id } }),
})
const profile = computed(() => sorted.value.find((item) => item.id === selectedId.value) ?? null)
const loading = computed(() => profiles.isPending.value)
const profileOptions = computed(() =>
  sorted.value.map((item) => ({
    value: item.id,
    label: `${item.label}${item.isPrimary ? ' (primary)' : ''} · /@${item.slug}`,
  })),
)

const preview = computed(() => (profile.value ? previewPersonFor(profile.value) : null))
const publicHref = computed(() =>
  profile.value
    ? router.resolve({ name: 'public-profile', params: { slug: profile.value.slug } }).href
    : '',
)

const savingDiscoverable = ref(false)
const discoverError = ref('')

async function setDiscoverable(value: boolean) {
  if (!profile.value) return
  savingDiscoverable.value = true
  discoverError.value = ''
  try {
    await privacy.save(profile.value.id, { discoverable: value })
    toast.add({
      severity: 'success',
      summary: value ? 'You’re now in people search' : 'Hidden from people search',
      detail: value
        ? 'Kedak members can find you by name, title, company, industry and city.'
        : 'Your profile link still works for anyone.',
      life: 2400,
    })
  } catch (error) {
    discoverError.value = errorMessage(error)
  } finally {
    savingDiscoverable.value = false
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page discovery-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / PRIVACY & DISCOVERY"
      title="Privacy & discovery."
      intro="Choose whether people can find you in Kedak search, and control your public link. They’re separate settings."
    >
      <template #below>
        <div v-if="profileOptions.length > 1" class="people-field discovery-profile-picker">
          <span id="privacy-profile-label" class="people-label">Profile</span>
          <Select
            v-model="selectedId"
            class="kedak-select"
            :options="profileOptions"
            option-label="label"
            option-value="value"
            aria-labelledby="privacy-profile-label"
          />
        </div>
      </template>
    </PageHeader>

    <NoticePanel
      v-if="profiles.error.value"
      title="Your privacy settings couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(profiles.error.value) }}
      <template #actions>
        <Button
          class="kedak-action"
          icon="pi pi-refresh"
          label="Try again"
          @click="profiles.refetch()"
        />
      </template>
    </NoticePanel>

    <div v-else class="order-layout discovery-privacy">
      <div class="order-primary connect-stack">
        <section class="info-card ops-panel" aria-labelledby="privacy-search-title">
          <div class="connect-card-head">
            <h2 id="privacy-search-title">Search visibility</h2>
            <span
              v-if="profile"
              class="settings-badge"
              :class="profile.discoverable ? 'is-ok' : 'is-warn'"
            >
              {{ profile.discoverable ? 'Visible in search' : 'Hidden from search' }}
            </span>
          </div>
          <VisibilitySwitch
            id="privacy-discoverable"
            label="Show me in Kedak people search"
            :checked="profile?.discoverable ?? false"
            :loading="loading"
            :saving="savingDiscoverable"
            :disabled="Boolean(profile?.staffHolds?.discovery)"
            @change="setDiscoverable"
          >
            When on, signed-in Kedak members can find this profile by name, job title, company,
            industry or city, and it can be suggested to them. When off, you’re not listed anywhere,
            but anyone with your link can still open your profile.
          </VisibilitySwitch>
          <p v-if="profile?.staffHolds?.discovery" class="settings-note">
            <i class="pi pi-lock" aria-hidden="true"></i>
            <span
              >Kedak hid this profile from people search ({{
                profile.staffHolds.discovery.reason
              }}). Only Kedak can turn search back on. Your link still works.</span
            >
          </p>
          <p v-if="discoverError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ discoverError }}
          </p>
          <h3 class="discovery-subtitle">What this changes</h3>
          <VisibilityEffects
            :discoverable="profile?.discoverable"
            :published="profile?.isPublished"
            :loading="loading"
          />
        </section>

        <section class="info-card ops-panel" aria-labelledby="privacy-link-title">
          <h2 id="privacy-link-title">Profile link</h2>
          <ProfileLinkCard :profile="profile" :loading="loading" />
        </section>

        <section class="info-card ops-panel" aria-labelledby="privacy-public-title">
          <h2 id="privacy-public-title">What’s public</h2>
          <PublicFieldsList :profile="profile" :loading="loading" />
        </section>
      </div>

      <aside class="order-secondary">
        <section
          class="info-card ops-panel discovery-preview"
          aria-labelledby="privacy-preview-title"
        >
          <h2 id="privacy-preview-title">How others see you</h2>
          <p class="discovery-preview-intro">Your card in people search:</p>
          <PersonCard
            :person="preview"
            :loading="loading"
            :hidden="Boolean(profile) && !(profile?.discoverable && profile?.isPublished)"
            preview
          />
          <div v-if="profile" class="discovery-preview-actions">
            <ExternalTextLink :href="publicHref">Open my public profile</ExternalTextLink>
          </div>
          <p class="settings-note">
            <i class="pi pi-user" aria-hidden="true"></i>
            <span>
              <strong>View as a visitor:</strong> your public profile opens in a new tab exactly as
              anyone with the link sees it. To check the signed-out view, open the link in a private
              window.
            </span>
          </p>
        </section>
      </aside>
    </div>
  </main>
</template>
