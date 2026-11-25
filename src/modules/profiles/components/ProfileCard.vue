<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import type { MenuItem } from 'primevue/menuitem'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { Profile } from '../../../types/network'
import { formatRelative, profileUrl } from '../../../utils/format'
import { expandHex } from '../utils'

/** One of my profiles: identity, badges, link and actions. `loading` keeps the same shape. */
const props = withDefaults(
  defineProps<{ profile?: Profile | null; loading?: boolean; busy?: boolean }>(),
  {
    profile: null,
    loading: false,
    busy: false,
  },
)
const emit = defineEmits<{
  copy: [profile: Profile]
  primary: [profile: Profile]
  duplicate: [profile: Profile]
  publish: [profile: Profile, published: boolean]
  delete: [profile: Profile]
}>()

const menu = ref<InstanceType<typeof Menu> | null>(null)
const items = computed<MenuItem[]>(() => {
  const p = props.profile
  if (!p) return []
  return [
    { label: 'Copy link', icon: 'pi pi-copy', command: () => emit('copy', p) },
    {
      label: 'Set as primary',
      icon: 'pi pi-star',
      disabled: p.isPrimary,
      command: () => emit('primary', p),
    },
    { label: 'Duplicate', icon: 'pi pi-clone', command: () => emit('duplicate', p) },
    {
      label: p.isPublished ? 'Unpublish' : 'Publish',
      icon: p.isPublished ? 'pi pi-eye-slash' : 'pi pi-eye',
      command: () => emit('publish', p, !p.isPublished),
    },
    { separator: true },
    {
      label: 'Delete',
      icon: 'pi pi-trash',
      class: 'profiles-menu-danger',
      command: () => emit('delete', p),
    },
  ]
})
</script>

<template>
  <article class="info-card ops-panel profiles-card" :aria-busy="props.loading || undefined">
    <span
      class="profiles-card-band"
      :style="
        props.profile
          ? { '--profile-accent': expandHex(props.profile.branding.accent) || '#c4622d' }
          : undefined
      "
      aria-hidden="true"
    ></span>
    <div class="profiles-card-head">
      <PersonAvatar
        :name="props.profile?.fullName"
        :photo-url="props.profile?.photoUrl"
        :loading="props.loading"
        size="large"
      />
      <div class="profiles-card-identity">
        <h2>
          <SkeletonText v-if="props.loading || !props.profile" width="9rem" />
          <template v-else>{{ props.profile.fullName }}</template>
        </h2>
        <small>
          <SkeletonText v-if="props.loading || !props.profile" width="11rem" />
          <template v-else>{{
            [props.profile.jobTitle, props.profile.company].filter(Boolean).join(' · ') ||
            'No title yet'
          }}</template>
        </small>
      </div>
      <button
        v-if="props.profile"
        type="button"
        class="profiles-icon-button"
        :aria-label="`More actions for ${props.profile.label}`"
        aria-haspopup="true"
        :disabled="props.busy"
        @click="menu?.toggle($event)"
      >
        <i class="pi pi-ellipsis-v" aria-hidden="true"></i>
      </button>
      <Menu v-if="props.profile" ref="menu" :model="items" popup class="profiles-menu" />
    </div>

    <div class="profiles-card-badges">
      <template v-if="props.loading || !props.profile">
        <span class="settings-badge"><SkeletonText width="3rem" /></span>
        <span class="settings-badge"><SkeletonText width="4.5rem" /></span>
      </template>
      <template v-else>
        <span class="settings-badge">{{ props.profile.label }}</span>
        <span v-if="props.profile.isPrimary" class="settings-badge is-ok"
          ><i class="pi pi-star-fill" aria-hidden="true"></i> Primary</span
        >
        <span class="settings-badge" :class="props.profile.isPublished ? 'is-ok' : 'is-warn'">
          <i
            :class="props.profile.isPublished ? 'pi pi-eye' : 'pi pi-eye-slash'"
            aria-hidden="true"
          ></i>
          {{ props.profile.isPublished ? 'Published' : 'Unpublished' }}
        </span>
      </template>
    </div>

    <p class="connect-profile-url">
      <SkeletonText v-if="props.loading || !props.profile" width="12rem" />
      <template v-else>{{ profileUrl(props.profile.slug).replace(/^https?:\/\//, '') }}</template>
    </p>
    <small class="profiles-hint">
      <SkeletonText v-if="props.loading || !props.profile" width="7rem" />
      <template v-else>Updated {{ formatRelative(props.profile.updatedAt) }}</template>
    </small>

    <div class="profiles-card-actions">
      <template v-if="props.profile && !props.loading">
        <Button
          as="router-link"
          :to="{ name: 'profile-edit', params: { id: props.profile.id } }"
          class="kedak-action"
          icon="pi pi-pencil"
          label="Edit"
        />
        <RouterLink
          :to="{ name: 'public-profile', params: { slug: props.profile.slug } }"
          target="_blank"
          class="text-link text-link--forward"
        >
          <span class="text-link-label">View page</span>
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
      <template v-else>
        <span class="profiles-skeleton-button"><SkeletonText width="100%" /></span>
      </template>
    </div>
  </article>
</template>
