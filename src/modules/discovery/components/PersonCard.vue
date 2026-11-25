<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Skeleton from 'primevue/skeleton'
import ActionButton from '../../../components/ActionButton.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { DirectoryPerson } from '../../../services/discovery'
import { initialsOf } from '../../../utils/format'
import ExternalTextLink from './ExternalTextLink.vue'

/**
 * One person in the directory: the same card in search results, suggestions and the privacy
 * page preview. While `loading` it keeps the exact shape with placeholders. `hidden` dims the
 * card with a "Not shown in search" overlay (preview of a non-discoverable profile).
 */
const props = withDefaults(
  defineProps<{
    person?: DirectoryPerson | null
    loading?: boolean
    saved?: boolean
    saving?: boolean
    hidden?: boolean
    /** Preview mode: no save action (it's your own card). */
    preview?: boolean
    headingLevel?: 2 | 3
  }>(),
  {
    person: null,
    loading: false,
    saved: false,
    saving: false,
    hidden: false,
    preview: false,
    headingLevel: 3,
  },
)
defineEmits<{ save: [person: DirectoryPerson] }>()

const router = useRouter()
const profileHref = computed(() =>
  props.person
    ? router.resolve({ name: 'public-profile', params: { slug: props.person.slug } }).href
    : '',
)
const role = computed(() =>
  [props.person?.jobTitle, props.person?.company].filter(Boolean).join(' · '),
)
</script>

<template>
  <article
    class="discovery-card"
    :class="{ 'is-hidden': props.hidden, 'is-you': props.person?.isYou }"
    :aria-busy="props.loading || undefined"
    :aria-hidden="props.loading || undefined"
  >
    <div class="discovery-card-head">
      <Skeleton v-if="props.loading" shape="circle" size="56px" class="discovery-avatar-skeleton" />
      <img
        v-else-if="props.person?.photoUrl"
        :src="props.person.photoUrl"
        :alt="props.person.fullName"
        class="discovery-avatar is-photo"
      />
      <span
        v-else
        class="discovery-avatar"
        :style="{ background: props.person?.accent }"
        aria-hidden="true"
      >
        {{ initialsOf(props.person?.fullName ?? '') }}
      </span>
      <div class="discovery-card-identity">
        <component :is="`h${props.headingLevel}`" class="discovery-card-name">
          <SkeletonText v-if="props.loading" width="8.5rem" />
          <template v-else>
            <span>{{ props.person?.fullName }}</span>
            <span v-if="props.person?.isYou" class="settings-badge is-ok discovery-you">You</span>
          </template>
        </component>
        <p class="discovery-card-role">
          <SkeletonText v-if="props.loading" width="10rem" />
          <template v-else>{{ role || 'Kedak member' }}</template>
        </p>
      </div>
    </div>

    <p class="discovery-card-meta">
      <span class="discovery-card-location">
        <i class="pi pi-map-marker" aria-hidden="true"></i>
        <SkeletonText v-if="props.loading" width="7rem" />
        <template v-else>{{ props.person?.location || 'Location not set' }}</template>
      </span>
      <span v-if="props.loading || props.person?.industry" class="discovery-industry">
        <SkeletonText v-if="props.loading" width="4.5rem" />
        <template v-else>{{ props.person?.industry }}</template>
      </span>
    </p>

    <p class="discovery-card-bio">
      <template v-if="props.loading">
        <SkeletonText width="100%" />
        <SkeletonText width="70%" />
      </template>
      <template v-else>{{ props.person?.bio || 'No bio yet.' }}</template>
    </p>

    <div v-if="!props.preview" class="discovery-card-actions">
      <template v-if="props.loading">
        <Skeleton width="9.5rem" height="36px" border-radius="10px" />
        <SkeletonText width="5.5rem" />
      </template>
      <template v-else-if="props.person">
        <template v-if="!props.person.isYou && !props.preview">
          <span v-if="props.saved" class="settings-badge is-ok discovery-saved">
            <i class="pi pi-check" aria-hidden="true"></i> Saved to contacts
          </span>
          <ActionButton
            v-else
            kind="edit"
            icon="pi pi-user-plus"
            label="Save to contacts"
            compact
            :loading="props.saving"
            :aria-label="`Save ${props.person.fullName} to contacts`"
            @click="$emit('save', props.person)"
          />
        </template>
        <ExternalTextLink :href="profileHref"
          >View profile<span class="visually-hidden"
            >: {{ props.person.fullName }}</span
          ></ExternalTextLink
        >
      </template>
    </div>

    <div v-if="props.hidden" class="discovery-card-overlay">
      <span><i class="pi pi-eye-slash" aria-hidden="true"></i> Not shown in search</span>
    </div>
  </article>
</template>
