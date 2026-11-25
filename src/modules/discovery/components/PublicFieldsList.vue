<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { Profile } from '../../../types/network'
import { PUBLIC_FIELD_LABELS, publicFields, type EditTab } from '../public-fields'

/**
 * "What's public": every field the public page can show, marked shown or hidden, with a link
 * to the profile editor tab that changes it. Labels render while loading; only the state pulses.
 */
const props = withDefaults(defineProps<{ profile?: Profile | null; loading?: boolean }>(), {
  profile: null,
  loading: false,
})

const router = useRouter()
const fields = computed(() => (props.profile ? publicFields(props.profile) : []))
const shownCount = computed(() => fields.value.filter((field) => field.shown).length)

/** The editor belongs to the profiles module; link only once that route exists. */
function editLink(tab: EditTab) {
  if (!props.profile || !router.hasRoute('profile-edit')) return null
  return { name: 'profile-edit', params: { id: props.profile.id }, query: { tab } }
}
</script>

<template>
  <div class="discovery-public">
    <p class="discovery-public-summary" aria-live="polite">
      <SkeletonText v-if="props.loading || !props.profile" width="14rem" />
      <template v-else>
        {{ shownCount }} of {{ fields.length }} items are on your public page.
      </template>
    </p>
    <ul class="discovery-fields">
      <template v-if="props.loading || !props.profile">
        <li
          v-for="[label, icon] in PUBLIC_FIELD_LABELS"
          :key="label"
          class="discovery-field"
          aria-hidden="true"
        >
          <i :class="icon" class="discovery-field-icon" aria-hidden="true"></i>
          <span class="discovery-field-copy"
            ><strong>{{ label }}</strong></span
          >
          <span class="discovery-field-state"><SkeletonText width="3.5rem" /></span>
          <span class="discovery-field-edit"><SkeletonText width="2rem" /></span>
        </li>
      </template>
      <template v-else>
        <li
          v-for="field in fields"
          :key="field.key"
          class="discovery-field"
          :class="{ 'is-hidden': !field.shown }"
        >
          <i :class="field.icon" class="discovery-field-icon" aria-hidden="true"></i>
          <span class="discovery-field-copy">
            <strong>{{ field.label }}</strong>
            <small v-if="field.detail">{{ field.detail }}</small>
          </span>
          <span class="discovery-field-state">
            <span v-if="field.shown" class="settings-badge is-ok">
              <i class="pi pi-eye" aria-hidden="true"></i> Shown
            </span>
            <span v-else class="settings-badge">
              <i class="pi pi-eye-slash" aria-hidden="true"></i> Hidden
            </span>
          </span>
          <span class="discovery-field-edit">
            <RouterLink v-if="editLink(field.tab)" :to="editLink(field.tab)!" class="settings-link">
              Edit<span class="visually-hidden"> {{ field.label.toLowerCase() }}</span>
            </RouterLink>
          </span>
        </li>
      </template>
    </ul>
    <p class="settings-note discovery-private-note">
      <i class="pi pi-lock" aria-hidden="true"></i>
      <span>
        <strong>Never public:</strong> your login email (unless you add it to the profile yourself),
        your contacts, private notes, leads and analytics. Search results show even less: name,
        photo, job title, company, industry, location, bio and website.
      </span>
    </p>
  </div>
</template>
