<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import { useTheme } from '../../../composables/useTheme'
import { useProfiles, usePublicProfile, usePublicTeam } from '../../../queries/profiles'
import { toVCard } from '../../../services/contacts'
import { errorMessage, ServiceError } from '../../../services/errors'
import { pageAcquisition } from '../../../services/attribution'
import { EVENT_SOURCES, recordPublicEvent, type EventSource } from '../../../services/profiles'
import { useAuthStore } from '../../../stores/auth'
import { copyText, downloadFile } from '../../../utils/clipboard'
import { profileUrl } from '../../../utils/format'
import ExchangeDialog from '../components/ExchangeDialog.vue'
import GalleryLightbox from '../components/GalleryLightbox.vue'
import ProfilePreview from '../components/ProfilePreview.vue'
import QrDialog from '../components/QrDialog.vue'
import { SHOP_ROUTE } from '../components/public/platformStyles'
import { expandHex } from '../utils'

/**
 * Public profile (/@slug): what people see when they tap a card, scan the QR code or open the
 * link. Works signed in or out; discoverability doesn't affect it. Records a view and link
 * clicks with the source from ?src= (nfc | qr | link | wallet | email-signature). The owner
 * (signed in, own slug) also gets an "Edit your profile" button in the top bar and isn't counted.
 */
const route = useRoute()
const toast = useToast()
const auth = useAuthStore()
const { isDark, toggleTheme } = useTheme()

const slug = computed(() => String(route.params.slug ?? ''))
const query = usePublicProfile(slug)
const data = computed(() => query.data.value ?? null)
const profile = computed(() => data.value?.profile ?? null)
const url = computed(() => profileUrl(slug.value))

const team = usePublicTeam(
  slug,
  () => data.value?.accountId,
  () => Boolean(profile.value?.showTeam),
)
// "Made with Kedak Connect": hidden for owners on plans that remove the badge (the public
// profile response says which).
const showBadge = computed(() => data.value?.showKedakBadge === true)

// Owner: only ask for "my profiles" when someone is signed in.
const mine = useProfiles(() => auth.isSignedIn)
const ownProfile = computed(() =>
  auth.isSignedIn ? (mine.data.value?.find((item) => item.slug === slug.value) ?? null) : null,
)
const editTo = computed(() =>
  ownProfile.value ? { name: 'profile-edit', params: { id: ownProfile.value.id } } : null,
)

const source = computed<EventSource>(() => {
  const value = String(route.query.src ?? '')
  return (EVENT_SOURCES as string[]).includes(value) ? (value as EventSource) : 'link'
})

// Campaign (utm_* in this page's URL) and referring site, sent with every event (aggregate
// audience analytics; no cookie, the API keeps only cleaned values).
const acquisition = pageAcquisition()

function track(kind: 'view' | 'click' | 'save-contact', linkId?: string) {
  if (!data.value || ownProfile.value) return
  recordPublicEvent(data.value.accountId, {
    profileId: data.value.profile.id,
    kind,
    linkId,
    source: source.value,
    ...acquisition,
  })
}

// --- Exchange sheet (auto-prompt once per visit) -----------------------------------------
const exchangeOpen = ref(false)
let promptTimer: ReturnType<typeof setTimeout> | undefined
watch(
  profile,
  (value, previous) => {
    if (!value || value.id === previous?.id) return
    document.title = `${value.fullName} · Kedak Connect`
    track('view')
    const key = `kedak-connect:prompted:${value.id}`
    let prompted: boolean
    try {
      prompted = sessionStorage.getItem(key) === '1'
    } catch {
      prompted = false
    }
    if (value.leadCapture.enabled && value.leadCapture.autoPrompt && !prompted) {
      promptTimer = setTimeout(() => {
        if (ownProfile.value) return
        exchangeOpen.value = true
        try {
          sessionStorage.setItem(key, '1')
        } catch {
          // Storage blocked: the prompt may show again next visit.
        }
      }, 2000)
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => clearTimeout(promptTimer))

watch(
  () => query.error.value,
  (error) => {
    if (error) document.title = 'Profile not available · Kedak Connect'
  },
)

// --- Actions ------------------------------------------------------------------------------
function saveContact() {
  const value = profile.value
  if (!value) return
  downloadFile(
    `${value.slug}.vcf`,
    toVCard({ ...value, website: value.website || url.value }),
    'text/vcard',
  )
  track('save-contact')
  toast.add({
    severity: 'success',
    summary: 'Contact downloaded',
    detail: 'Open the file to add it to your contacts.',
    life: 2400,
  })
}

async function share() {
  const value = profile.value
  if (!value) return
  const payload = {
    title: value.fullName,
    text: `${value.fullName}${value.jobTitle ? `, ${value.jobTitle}` : ''}`,
    url: url.value,
  }
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(payload)
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  await copyText(url.value)
  toast.add({ severity: 'success', summary: 'Link copied', detail: url.value, life: 2400 })
}

const qrOpen = ref(false)
const lightboxIndex = ref<number | null>(null)

const notFound = computed(
  // Suspended owners' pages (403 profile_unavailable) read the same as missing ones.
  () =>
    query.error.value instanceof ServiceError &&
    ['not_found', 'profile_unavailable'].includes(query.error.value.code),
)
const backdrop = computed(() => ({
  '--profile-accent': expandHex(profile.value?.branding.accent ?? '') || '#c4622d',
}))
</script>

<template>
  <div class="pp-page" :class="{ 'has-error': query.error.value }" :style="backdrop">
    <main class="pp-page-main">
      <template v-if="query.error.value">
        <div class="pp-page-bar">
          <RouterLink to="/" class="pp-page-home">Kedak Connect</RouterLink>
          <RouterLink :to="SHOP_ROUTE" class="pp-get-card">
            <i class="pi pi-credit-card" aria-hidden="true"></i> Get Card
          </RouterLink>
        </div>
        <NoticePanel
          :level="1"
          :title="notFound ? 'This profile isn’t available.' : 'This profile couldn’t load.'"
          :tone="notFound ? 'info' : 'warning'"
          :icon="notFound ? 'pi pi-user-minus' : 'pi pi-exclamation-triangle'"
        >
          {{
            notFound
              ? `${errorMessage(query.error.value)} Check the link, or ask the owner for a new one.`
              : errorMessage(query.error.value)
          }}
          <template #actions>
            <Button
              v-if="!notFound"
              class="kedak-action"
              label="Try again"
              @click="query.refetch()"
            />
            <Button
              v-else
              as="router-link"
              to="/"
              class="kedak-action"
              label="About Kedak Connect"
            />
            <RouterLink v-if="notFound" to="/signup" class="text-link text-link--forward">
              <span class="text-link-label">Create your own profile</span>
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
            </RouterLink>
          </template>
        </NoticePanel>
      </template>

      <ProfilePreview
        v-else
        :profile="profile"
        :loading="query.isPending.value"
        :team="team.data.value ?? null"
        @save-contact="saveContact"
        @exchange="exchangeOpen = true"
        @open-image="lightboxIndex = $event"
        @link="track('click', $event)"
        @qr="qrOpen = true"
        @share="share"
      >
        <template #tools>
          <RouterLink
            v-if="editTo"
            :to="editTo"
            class="pp-icon-button"
            aria-label="Edit your profile"
            title="Edit your profile"
          >
            <i class="pi pi-pencil" aria-hidden="true"></i>
          </RouterLink>
          <button type="button" class="pp-icon-button" aria-label="Share profile" @click="share">
            <i class="pi pi-share-alt" aria-hidden="true"></i>
          </button>
          <button
            type="button"
            class="pp-icon-button"
            :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
            @click="toggleTheme"
          >
            <i :class="isDark ? 'pi pi-sun' : 'pi pi-moon'" aria-hidden="true"></i>
          </button>
        </template>
        <template v-if="showBadge" #footer>
          <footer class="pp-footer">
            <span>Made with <RouterLink to="/">Kedak Connect</RouterLink></span>
            <span aria-hidden="true">·</span>
            <RouterLink :to="SHOP_ROUTE">Get a Kedak card</RouterLink>
          </footer>
        </template>
      </ProfilePreview>
    </main>

    <template v-if="profile && data">
      <ExchangeDialog
        v-if="profile.leadCapture.enabled"
        v-model:visible="exchangeOpen"
        :account-id="data.accountId"
        :profile="profile"
      />
      <QrDialog
        v-model:visible="qrOpen"
        :url="url"
        :name="profile.fullName"
        :slug="profile.slug"
        :can-scan="!!ownProfile"
      />
      <GalleryLightbox v-model:index="lightboxIndex" :images="profile.gallery" />
    </template>
  </div>
</template>
