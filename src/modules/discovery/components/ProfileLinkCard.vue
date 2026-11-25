<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import BarsLoader from '../../../components/BarsLoader.vue'
import CopyButton from '../../../components/CopyButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useSlugCheck, useUpdatePrivacy } from '../../../queries/discovery'
import { errorMessage, fieldError } from '../../../services/errors'
import type { Profile } from '../../../types/network'
import { confirmAction, profileUrl } from '../../../utils/format'
import ExternalTextLink from './ExternalTextLink.vue'
import VisibilitySwitch from './VisibilitySwitch.vue'

/**
 * The profile link: full URL (copy / open), the username with live availability, and the
 * Published switch. Published is the only setting that can turn the link off; search
 * visibility never does.
 */
const props = withDefaults(defineProps<{ profile?: Profile | null; loading?: boolean }>(), {
  profile: null,
  loading: false,
})

const router = useRouter()
const toast = useToast()
const privacy = useUpdatePrivacy()

const url = computed(() => (props.profile ? profileUrl(props.profile.slug) : ''))
const openHref = computed(() =>
  props.profile
    ? router.resolve({ name: 'public-profile', params: { slug: props.profile.slug } }).href
    : '',
)
const origin = window.location.host

// --- Username ------------------------------------------------------------------------------
const slug = ref('')
const debounced = ref('')
const slugError = ref('')
const savingSlug = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.profile?.slug,
  (value) => {
    slug.value = value ?? ''
    debounced.value = value ?? ''
    slugError.value = ''
  },
  { immediate: true },
)
watch(slug, (value) => {
  slugError.value = ''
  clearTimeout(timer)
  timer = setTimeout(() => (debounced.value = value), 300)
})
onBeforeUnmount(() => clearTimeout(timer))

function normalise(event: Event) {
  const input = event.target as HTMLInputElement
  slug.value = input.value.toLowerCase().replace(/\s+/g, '-')
}

const changed = computed(() => Boolean(props.profile) && slug.value !== props.profile?.slug)
const settled = computed(() => debounced.value === slug.value)
const check = useSlugCheck(
  debounced,
  () => props.profile?.id ?? '',
  () => changed.value && settled.value && debounced.value.length > 0,
)
const checking = computed(() => changed.value && (!settled.value || check.isFetching.value))
const availability = computed(() => (changed.value && settled.value ? check.data.value : undefined))
const problem = computed(() => {
  if (slugError.value) return slugError.value
  if (changed.value && !slug.value) return 'Enter a username.'
  const result = availability.value
  if (!result || checking.value) return ''
  if (result.problem) return result.problem
  return result.available ? '' : 'That username is taken. Try another.'
})
const canSave = computed(
  () => changed.value && !checking.value && availability.value?.available === true,
)

async function saveSlug() {
  const profile = props.profile
  if (!profile || !canSave.value) return
  const next = slug.value
  if (
    !confirmAction(
      `Change your link to /@${next}?\n\nThe old link /@${profile.slug} will stop working, including on cards, QR codes and signatures you’ve already shared.`,
    )
  ) {
    return
  }
  savingSlug.value = true
  try {
    await privacy.save(profile.id, { slug: next })
    toast.add({
      severity: 'success',
      summary: 'Username saved',
      detail: `Your link is now /@${next}.`,
      life: 2400,
    })
  } catch (error) {
    slugError.value = fieldError(error, 'slug') || errorMessage(error)
  } finally {
    savingSlug.value = false
  }
}

function resetSlug() {
  slug.value = props.profile?.slug ?? ''
  debounced.value = slug.value
  slugError.value = ''
}

// --- Published -----------------------------------------------------------------------------
const savingPublished = ref(false)
const publishError = ref('')

async function setPublished(value: boolean) {
  const profile = props.profile
  if (!profile) return
  if (
    !value &&
    !confirmAction(
      `Unpublish this profile?\n\nAnyone who opens /@${profile.slug}, taps your card or scans your QR code will see “not available” until you publish it again. Unpublished profiles are also never listed in search.\n\nTo stay reachable by link but leave search, keep it published and turn off search visibility instead.`,
    )
  ) {
    return
  }
  savingPublished.value = true
  publishError.value = ''
  try {
    await privacy.save(profile.id, { isPublished: value })
    toast.add({
      severity: 'success',
      summary: value ? 'Profile published' : 'Profile unpublished',
      detail: value ? 'Your link works again for anyone.' : 'Your link now shows “not available”.',
      life: 2400,
    })
  } catch (error) {
    publishError.value = errorMessage(error)
  } finally {
    savingPublished.value = false
  }
}
</script>

<template>
  <div class="discovery-link">
    <div class="discovery-url-box">
      <span class="people-label">Your public link</span>
      <p class="discovery-url" :class="{ 'is-off': props.profile && !props.profile.isPublished }">
        <i class="pi pi-link" aria-hidden="true"></i>
        <SkeletonText v-if="props.loading || !props.profile" width="15rem" />
        <span v-else>{{ url }}</span>
      </p>
      <div v-if="props.profile && !props.loading" class="connect-inline-actions">
        <CopyButton :text="url" label="Copy link" compact />
        <ExternalTextLink :href="openHref">Open</ExternalTextLink>
      </div>
    </div>

    <form class="discovery-slug-form" novalidate @submit.prevent="saveSlug">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            id="privacy-slug"
            :model-value="slug"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            maxlength="40"
            :disabled="props.loading || !props.profile"
            :invalid="Boolean(problem)"
            aria-describedby="privacy-slug-help privacy-slug-status"
            @input="normalise"
          />
          <label for="privacy-slug">Username</label>
        </FloatLabel>
        <small id="privacy-slug-help" class="discovery-help">
          <span
            >{{ origin }}/@<strong>{{ slug || 'username' }}</strong></span
          >
          <span>3–40 lowercase letters, numbers or hyphens</span>
        </small>
        <span id="privacy-slug-status" aria-live="polite">
          <small v-if="problem" class="ops-field-error" role="alert">{{ problem }}</small>
          <small v-else-if="checking" class="discovery-help"
            ><BarsLoader label="Checking" /> Checking availability…</small
          >
          <small v-else-if="canSave" class="discovery-available">
            <i class="pi pi-check-circle" aria-hidden="true"></i> /@{{ slug }} is available
          </small>
        </span>
      </div>
      <div v-if="changed" class="connect-inline-actions">
        <ActionButton
          kind="save"
          label="Save username"
          :loading="savingSlug"
          :disabled="!canSave"
        />
        <ActionButton kind="cancel" :disabled="savingSlug" @click="resetSlug" />
      </div>
    </form>

    <VisibilitySwitch
      id="privacy-published"
      label="Published"
      :checked="props.profile?.isPublished ?? false"
      :loading="props.loading || !props.profile"
      :saving="savingPublished"
      @change="setPublished"
    >
      On: your link, card taps and QR code open your profile for anyone, signed in or not. Off: they
      show “not available”. This is separate from search visibility.
    </VisibilitySwitch>
    <p v-if="publishError" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ publishError }}
    </p>

    <NoticePanel
      v-if="props.profile && !props.profile.isPublished"
      title="Your profile link is turned off."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      Anyone opening /@{{ props.profile.slug }}, tapping your card or scanning your QR code sees
      “not available”. It’s also not listed in search. Turn on Published to make it work again.
    </NoticePanel>
  </div>
</template>
