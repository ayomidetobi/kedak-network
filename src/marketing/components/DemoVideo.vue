<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { DEMO_VIDEO } from '../video'

/**
 * Demo video frame (16:9). Source and copy: marketing/video.ts.
 *
 * - Autoplay (video files): muted and looping, with controls to unmute. Nothing downloads until the
 *   frame scrolls into view; it plays while visible and pauses when it leaves. Visitors who
 *   prefer reduced motion get the poster and a play button instead.
 * - Otherwise: poster first; the video (or YouTube embed) loads only after the visitor presses play.
 */
const video = DEMO_VIDEO
const player = ref<HTMLVideoElement | null>(null)
const frame = ref<HTMLElement | null>(null)

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const autoplay = Boolean(video.autoplay && video.src && !reducedMotion)
const playing = ref(autoplay)

let observer: IntersectionObserver | null = null
onMounted(() => {
  if (!autoplay || !frame.value || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(
    ([entry]) => {
      const media = player.value
      if (!media || !entry) return
      if (entry.isIntersecting) {
        media.muted = true // browsers only allow autoplay without sound
        media.play().catch(() => undefined)
      } else if (!media.paused) {
        media.pause()
      }
    },
    { threshold: 0.4 },
  )
  observer.observe(frame.value)
})
onBeforeUnmount(() => observer?.disconnect())

const kind = computed(() => (video.src ? 'file' : video.youtubeId ? 'youtube' : 'none'))
const embedUrl = computed(
  () =>
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?autoplay=1&rel=0&modestbranding=1`,
)

async function play() {
  playing.value = true
  if (kind.value === 'file') {
    await nextTick()
    player.value?.focus()
    player.value?.play().catch(() => undefined)
  }
}
</script>

<template>
  <figure class="mk-video" :class="{ 'is-square': video.shape === 'square' }">
    <div ref="frame" class="mk-video-frame">
      <video
        v-if="playing && kind === 'file'"
        ref="player"
        class="mk-video-media"
        :src="video.src"
        :poster="video.poster || undefined"
        controls
        playsinline
        preload="none"
        :muted="autoplay"
        :loop="autoplay"
        :aria-label="video.title"
      ></video>
      <iframe
        v-else-if="playing && kind === 'youtube'"
        class="mk-video-media"
        :src="embedUrl"
        :title="video.title"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>
      <div v-else class="mk-video-poster" :class="{ 'has-image': video.poster }">
        <img v-if="video.poster" :src="video.poster" alt="" class="mk-video-poster-image" />
        <div v-else class="mk-video-scene" aria-hidden="true">
          <span class="mk-video-phone">
            <span class="mk-video-phone-avatar">SR</span>
            <span class="mk-video-phone-line"></span>
            <span class="mk-video-phone-line is-short"></span>
            <span class="mk-video-phone-button">Save contact</span>
          </span>
          <span class="mk-video-card">
            <span>kedak</span>
            <i class="pi pi-wifi"></i>
          </span>
          <span class="mk-video-ripple"><i></i><i></i><i></i></span>
        </div>
        <button
          v-if="kind !== 'none'"
          type="button"
          class="mk-video-play"
          :aria-label="`Play video: ${video.title}`"
          @click="play"
        >
          <i class="pi pi-play" aria-hidden="true"></i>
        </button>
        <span v-else class="mk-video-soon">
          <i class="pi pi-video" aria-hidden="true"></i>
          Video coming soon
        </span>
        <span v-if="video.duration && kind !== 'none'" class="mk-video-duration">
          <span class="sr-only">Duration</span> {{ video.duration }}
        </span>
      </div>
    </div>
    <figcaption class="mk-video-caption">{{ video.caption }}</figcaption>
  </figure>
</template>
