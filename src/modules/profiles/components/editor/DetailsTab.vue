<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import BarsLoader from '../../../../components/BarsLoader.vue'
import { useSlugAvailability } from '../../../../queries/profiles'
import { BIO_MAX, LABEL_MAX, validateSlug } from '../../../../services/profiles'
import type { Profile } from '../../../../types/network'
import { initialsOf, profileUrl } from '../../../../utils/format'
import { cleanSlugInput, INDUSTRIES } from '../../utils'
import ImageUploadField from '../ImageUploadField.vue'
import ProfileField from '../ProfileField.vue'

/** Details: photo, name, title, contact details and the username (live availability check). */
const props = defineProps<{ errors: Record<string, string>; savedSlug: string }>()
const model = defineModel<Profile>({ required: true })

const id = useId()

// Username: debounce typing, then ask the service if it's free.
const debouncedSlug = ref(model.value.slug)
let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => model.value.slug,
  (slug) => {
    clearTimeout(timer)
    timer = setTimeout(() => (debouncedSlug.value = slug), 350)
  },
)
onBeforeUnmount(() => clearTimeout(timer))

const localSlugProblem = computed(() => validateSlug(model.value.slug))
const shouldCheck = computed(
  () => debouncedSlug.value !== props.savedSlug && !validateSlug(debouncedSlug.value),
)
const availability = useSlugAvailability(debouncedSlug, () => model.value.id, shouldCheck)
const slugState = computed<'same' | 'invalid' | 'checking' | 'available' | 'taken'>(() => {
  if (model.value.slug === props.savedSlug) return 'same'
  if (localSlugProblem.value) return 'invalid'
  if (
    debouncedSlug.value !== model.value.slug ||
    availability.isFetching.value ||
    !availability.data.value
  )
    return 'checking'
  return availability.data.value.available ? 'available' : 'taken'
})
const slugError = computed(() => {
  if (slugState.value === 'invalid') return localSlugProblem.value
  if (slugState.value === 'taken')
    return availability.data.value?.problem || 'That link is taken. Try another.'
  return props.errors.slug ?? ''
})

function onSlugInput(value: string | undefined) {
  model.value.slug = cleanSlugInput(value ?? '')
}
</script>

<template>
  <div class="connect-stack">
    <section class="info-card ops-panel" aria-labelledby="details-photo">
      <h2 id="details-photo">Photo</h2>
      <ImageUploadField
        v-model="model.photoUrl"
        label="Profile photo"
        purpose="photo"
        shape="circle"
        :placeholder="initialsOf(model.fullName)"
        hint="A square photo works best. PNG, JPG or WebP up to 5 MB."
      />
    </section>

    <section class="info-card ops-panel" aria-labelledby="details-about">
      <h2 id="details-about">About you</h2>
      <div class="profiles-form-grid">
        <ProfileField
          v-model="model.fullName"
          label="Full name"
          autocomplete="name"
          :maxlength="80"
          :error="props.errors.fullName"
        />
        <ProfileField
          v-model="model.label"
          label="Profile label (only you see it)"
          :maxlength="LABEL_MAX"
          :error="props.errors.label"
        />
        <ProfileField
          v-model="model.jobTitle"
          label="Job title"
          autocomplete="organization-title"
          :maxlength="80"
        />
        <ProfileField
          v-model="model.company"
          label="Company"
          autocomplete="organization"
          :maxlength="80"
        />
        <ProfileField
          v-model="model.bio"
          class="is-wide"
          label="Bio"
          multiline
          counter
          :maxlength="BIO_MAX"
          hint="A sentence or two about what you do."
          :error="props.errors.bio"
        />
      </div>
    </section>

    <section class="info-card ops-panel" aria-labelledby="details-contact">
      <h2 id="details-contact">Contact details</h2>
      <div class="profiles-form-grid">
        <ProfileField
          v-model="model.email"
          label="Email"
          type="email"
          autocomplete="email"
          :error="props.errors.email"
        />
        <ProfileField
          v-model="model.phone"
          label="Phone"
          type="tel"
          autocomplete="tel"
          :error="props.errors.phone"
        />
        <ProfileField
          v-model="model.website"
          label="Website"
          type="url"
          autocomplete="url"
          hint="e.g. kedak.site"
          :error="props.errors.website"
        />
        <ProfileField
          v-model="model.location"
          label="Location"
          autocomplete="address-level2"
          :maxlength="80"
          hint="City, country"
        />
        <div class="people-field">
          <label :for="`${id}-industry`" class="people-label">Industry</label>
          <Select
            v-model="model.industry"
            :input-id="`${id}-industry`"
            :options="INDUSTRIES"
            placeholder="Choose an industry"
            class="kedak-select"
            show-clear
          />
          <small class="profiles-hint"
            >Used by people search filters when your profile is discoverable.</small
          >
        </div>
      </div>
    </section>

    <section class="info-card ops-panel" aria-labelledby="details-link">
      <h2 id="details-link">Profile link</h2>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-slug`"
            :model-value="model.slug"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            :invalid="Boolean(slugError)"
            :aria-describedby="`${id}-slug-status`"
            @update:model-value="onSlugInput"
          />
          <label :for="`${id}-slug`">Username</label>
        </FloatLabel>
        <small v-if="slugError" class="ops-field-error" role="alert">{{ slugError }}</small>
        <small :id="`${id}-slug-status`" class="profiles-slug-status" aria-live="polite">
          <template v-if="slugState === 'checking'"
            ><BarsLoader label="Checking" /> Checking availability…</template
          >
          <span v-else-if="slugState === 'available'" class="settings-badge is-ok"
            ><i class="pi pi-check" aria-hidden="true"></i> Available</span
          >
          <span v-else-if="slugState === 'same'" class="profiles-hint"
            >This is your current link.</span
          >
        </small>
      </div>
      <p class="connect-profile-url">{{ profileUrl(model.slug || 'username') }}</p>
      <p class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span
          >Changing the username changes your link and QR code. Cards already written keep the old
          link until you update them.</span
        >
      </p>
    </section>
  </div>
</template>
