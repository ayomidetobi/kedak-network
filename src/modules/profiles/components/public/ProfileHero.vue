<script setup lang="ts">
import { computed } from 'vue'
import Skeleton from 'primevue/skeleton'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import type { Profile } from '../../../../types/network'
import { initialsOf } from '../../../../utils/format'
import CardDecor from './CardDecor.vue'

/**
 * The profile card at the top of the public page: avatar in a disc with an accent ring, QR tile,
 * name, role and location over soft accent shapes. Colour (branding.cardTone: dark | light) and
 * design (branding.cardStyle: default | clay | neu) are shared with the company card (`bc-*`
 * classes in profiles.css). A cover image only tints the card faintly.
 */
const props = withDefaults(
  defineProps<{
    profile: Profile | null
    loading?: boolean
    /** Heading element for the name: h1 on the public page, p in the editor preview. */
    headingTag?: 'h1' | 'p'
  }>(),
  { loading: false, headingTag: 'h1' },
)
const emit = defineEmits<{ qr: [] }>()

const p = computed(() => (props.loading ? null : props.profile))
const tone = computed(() => p.value?.branding.cardTone ?? 'dark')
const design = computed(() => p.value?.branding.cardStyle ?? 'default')
const role = computed(() => [p.value?.jobTitle, p.value?.company].filter(Boolean).join(' · '))
</script>

<template>
  <header class="pp-hero bc-card" :class="[`is-${tone}`, `is-${design}`]">
    <span
      v-if="p?.branding.coverUrl"
      class="pp-hero-cover"
      :style="{ backgroundImage: `url(${p.branding.coverUrl})` }"
      aria-hidden="true"
    ></span>
    <CardDecor v-if="design !== 'neu'" />

    <span class="pp-hero-avatar bc-raised">
      <span class="pp-hero-ring">
        <Skeleton
          v-if="!p"
          shape="circle"
          width="var(--pp-avatar)"
          height="var(--pp-avatar)"
          class="pp-hero-photo is-skeleton"
        />
        <img v-else-if="p.photoUrl" :src="p.photoUrl" :alt="p.fullName" class="pp-hero-photo" />
        <span v-else class="pp-hero-photo is-initials" aria-hidden="true">{{
          initialsOf(p.fullName)
        }}</span>
      </span>
    </span>

    <div class="pp-hero-copy">
      <button
        type="button"
        class="pp-hero-qr bc-tile"
        aria-label="Show QR code"
        :disabled="!p"
        @click="emit('qr')"
      >
        <i class="pi pi-qrcode" aria-hidden="true"></i>
      </button>
      <component :is="props.headingTag" class="pp-hero-name">
        <SkeletonText v-if="!p" width="9rem" />
        <template v-else>{{ p.fullName }}</template>
      </component>
      <p v-if="!p || role" class="pp-hero-meta">
        <SkeletonText v-if="!p" width="7rem" />
        <span v-else>{{ role }}</span>
      </p>
      <p v-if="p?.location" class="pp-hero-meta pp-hero-place">
        <i class="pi pi-map-marker" aria-hidden="true"></i><span>{{ p.location }}</span>
      </p>
    </div>

    <span v-if="p?.branding.logoUrl" class="pp-hero-logo bc-tile">
      <img :src="p.branding.logoUrl" :alt="p.company ? `${p.company} logo` : 'Logo'" />
    </span>
  </header>
</template>
