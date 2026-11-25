<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Skeleton from 'primevue/skeleton'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { PublicTeamMember } from '../../../services/team'
import { parseVideoUrl } from '../../../services/profiles'
import type { Profile } from '../../../types/network'
import { formatBytes, initialsOf } from '../../../utils/format'
import { displayHost, expandHex, fileIcon, fileKind, luminance } from '../utils'
import ConnectTiles from './public/ConnectTiles.vue'
import ProfileCompanyCard from './public/ProfileCompanyCard.vue'
import ProfileHero from './public/ProfileHero.vue'
import ProfileTopBar from './public/ProfileTopBar.vue'
import { connectTiles } from './public/platformStyles'

/**
 * The profile as visitors see it. Used by the public page (/@slug) and, inside a phone frame,
 * as the editor's live preview (`phone`: video placeholders instead of embeds, no h1, the bottom
 * bar sticks inside the frame instead of the viewport). The accent comes from the profile's
 * branding. Actions are emitted so the page decides what they do (vCard, exchange sheet, QR,
 * share, lightbox, analytics). `editTo` makes it the owner's view (Edit buttons).
 */
const props = withDefaults(
  defineProps<{
    profile: Profile | null
    loading?: boolean
    phone?: boolean
    team?: { name: string; members: PublicTeamMember[] } | null
    editTo?: RouteLocationRaw | null
  }>(),
  { loading: false, phone: false, team: null, editTo: null },
)
const emit = defineEmits<{
  'save-contact': []
  exchange: []
  'open-image': [index: number]
  link: [linkId: string]
  qr: []
  share: []
}>()

const busy = computed(() => props.loading || !props.profile)
const p = computed(() => (busy.value ? null : props.profile))
const accent = computed(() => expandHex(props.profile?.branding.accent ?? '') || '#c4622d')
const style = computed(() => ({
  '--profile-accent': accent.value,
  // White on the accent (the reference look); ink only on genuinely light accents.
  '--profile-on-accent': luminance(accent.value) > 0.45 ? '#171719' : '#ffffff',
  // Accent used on black (hero, bottom bar): very dark accents are lifted so they stay visible.
  '--profile-accent-bright':
    luminance(accent.value) < 0.1
      ? `color-mix(in srgb, ${accent.value} 35%, #ffffff)`
      : accent.value,
}))

const tiles = computed(() => connectTiles(p.value))
const videos = computed(() =>
  (p.value?.videos ?? []).flatMap((video) => {
    const parsed = parseVideoUrl(video.url)
    return parsed ? [{ ...video, parsed }] : []
  }),
)
const company = computed(() => {
  const value = p.value?.companyProfile
  return value && (value.name || value.description) ? value : null
})
</script>

<template>
  <article
    class="pp"
    :class="{ 'is-phone': props.phone }"
    :style="style"
    :aria-busy="busy || undefined"
  >
    <ProfileTopBar :name="p?.fullName ?? null" :loading="busy">
      <template v-if="$slots.tools" #tools><slot name="tools" /></template>
    </ProfileTopBar>

    <ProfileHero
      :profile="p"
      :loading="busy"
      :heading-tag="props.phone ? 'p' : 'h1'"
      @qr="emit('qr')"
    />

    <section v-if="busy || p?.bio" class="pp-section">
      <h2 class="pp-heading">About</h2>
      <p v-if="busy" class="pp-text">
        <SkeletonText width="100%" /><SkeletonText width="94%" /><SkeletonText width="58%" />
      </p>
      <p v-else class="pp-text">{{ p?.bio }}</p>
    </section>

    <div class="pp-primary">
      <Skeleton v-if="busy" height="52px" border-radius="14px" class="pp-cta is-skeleton" />
      <template v-else>
        <!-- Same for everyone (owners too): saves the contact card (.vcf) -->
        <button type="button" class="pp-cta" @click="emit('save-contact')">
          <i class="pi pi-user-plus" aria-hidden="true"></i> Add to contacts
        </button>
        <RouterLink
          v-if="props.editTo"
          :to="props.editTo"
          class="text-link text-link--forward pp-exchange"
        >
          <span class="text-link-label">Edit your profile</span>
          <svg
            class="text-link-arrow"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </RouterLink>
        <button
          v-else-if="p?.leadCapture.enabled"
          type="button"
          class="text-link text-link--forward pp-exchange"
          @click="emit('exchange')"
        >
          <span class="text-link-label">Exchange contact</span>
          <svg
            class="text-link-arrow"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </button>
      </template>
    </div>

    <section v-if="busy || tiles.length" class="pp-section">
      <h2 class="pp-heading">Connect with me</h2>
      <ConnectTiles :tiles="tiles" :loading="busy" @link="emit('link', $event)" />
    </section>

    <template v-if="p">
      <section v-if="videos.length" class="pp-section">
        <h2 class="pp-heading">{{ videos.length === 1 ? 'Video' : 'Videos' }}</h2>
        <div class="pp-videos">
          <figure v-for="video in videos" :key="video.id" class="pp-video">
            <div class="profile-video-frame pp-video-frame">
              <span v-if="props.phone" class="pp-video-placeholder">
                <i
                  :class="video.parsed.provider === 'youtube' ? 'pi pi-youtube' : 'pi pi-video'"
                  aria-hidden="true"
                ></i>
              </span>
              <iframe
                v-else
                :src="video.parsed.embedUrl"
                :title="video.title || 'Video'"
                loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowfullscreen
                referrerpolicy="strict-origin-when-cross-origin"
              ></iframe>
            </div>
            <figcaption v-if="video.title">{{ video.title }}</figcaption>
          </figure>
        </div>
      </section>

      <section v-if="p.customLinks.length" class="pp-section">
        <h2 class="pp-heading">Links</h2>
        <ul class="pp-list">
          <li v-for="link in p.customLinks" :key="link.id">
            <a
              :href="link.url"
              class="pp-row"
              target="_blank"
              rel="noopener"
              @click="emit('link', link.id)"
            >
              <span class="pp-row-icon"
                ><i :class="link.icon || 'pi pi-link'" aria-hidden="true"></i
              ></span>
              <span class="pp-row-copy">
                <strong>{{ link.title }}</strong>
                <small>{{ displayHost(link.url) }}</small>
              </span>
              <i class="pi pi-angle-right pp-row-arrow" aria-hidden="true"></i>
            </a>
          </li>
        </ul>
      </section>

      <section v-if="p.gallery.length" class="pp-section">
        <h2 class="pp-heading">Gallery</h2>
        <ul class="pp-gallery">
          <li v-for="(image, index) in p.gallery" :key="image.id">
            <button
              type="button"
              class="pp-gallery-item"
              :aria-label="
                image.caption ? `Open photo: ${image.caption}` : `Open photo ${index + 1}`
              "
              @click="emit('open-image', index)"
            >
              <img :src="image.url" :alt="image.caption" loading="lazy" />
            </button>
          </li>
        </ul>
      </section>

      <section v-if="p.files.length" class="pp-section">
        <h2 class="pp-heading">Files</h2>
        <ul class="pp-list">
          <li v-for="file in p.files" :key="file.id">
            <a :href="file.url" :download="file.name" class="pp-row" @click="emit('link', file.id)">
              <span class="pp-row-icon"
                ><i :class="fileIcon(file.type)" aria-hidden="true"></i
              ></span>
              <span class="pp-row-copy">
                <strong>{{ file.name }}</strong>
                <small>{{ fileKind(file.name, file.type) }} · {{ formatBytes(file.size) }}</small>
              </span>
              <i class="pi pi-download pp-row-arrow" aria-hidden="true"></i>
            </a>
          </li>
        </ul>
      </section>

      <section v-if="company" class="pp-section">
        <h2 class="pp-heading">Company</h2>
        <ProfileCompanyCard
          :company="company"
          :tone="p.branding.cardTone"
          :design="p.branding.cardStyle"
          @link="(id) => emit('link', id)"
        />
      </section>

      <section v-if="p.showTeam && props.team?.members.length" class="pp-section">
        <h2 class="pp-heading">Meet the team</h2>
        <p class="pp-text pp-team-name">{{ props.team.name }}</p>
        <ul class="pp-team">
          <li v-for="member in props.team.members" :key="member.id">
            <img
              v-if="member.photoUrl"
              :src="member.photoUrl"
              :alt="member.fullName"
              class="pp-team-avatar"
            />
            <span v-else class="pp-team-avatar" aria-hidden="true">{{
              initialsOf(member.fullName)
            }}</span>
            <strong>{{ member.fullName }}</strong>
            <small>{{ member.jobTitle }}</small>
          </li>
        </ul>
      </section>
    </template>

    <slot name="footer" />
  </article>
</template>
