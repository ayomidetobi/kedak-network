<script setup lang="ts">
import { computed } from 'vue'
import Skeleton from 'primevue/skeleton'
import BrandMark from '../../../components/BrandMark.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { Profile } from '../../../types/network'
import { initialsOf } from '../../../utils/format'
import { useBrandColour } from '../composables/useBrandColour'
import { readableOn, shade } from '../utils/brand'
import QrCode from './QrCode.vue'

/**
 * Mockup of the wallet pass: Apple's generic pass (header, primary, secondary fields, barcode)
 * or Google's generic pass (logo row, header, fields, barcode). Coloured like the real passes:
 * the brand colour on Pro and Team, Kedak copper otherwise, the same in light and dark mode.
 */
const props = withDefaults(
  defineProps<{
    kind: 'apple' | 'google'
    profile: Profile | null
    qrValue: string
    loading?: boolean
  }>(),
  { loading: false },
)

const name = computed(() => props.profile?.fullName || 'Your name')
const company = computed(() => props.profile?.company || props.profile?.companyProfile.name || '')
const { brand } = useBrandColour(() => props.profile)
const passColours = computed(() => ({
  '--pass-bg': brand.value,
  '--pass-deep': shade(brand.value, 0.22),
  '--pass-fg': readableOn(brand.value),
}))
const qrStyle = {
  foreground: '#171719',
  background: '#ffffff',
  errorCorrection: 'M' as const,
  mark: false,
}
</script>

<template>
  <figure
    class="wallet-pass"
    :class="`is-${kind}`"
    :style="passColours"
    :aria-label="`${kind === 'apple' ? 'Apple' : 'Google'} Wallet pass preview`"
    :aria-busy="loading || undefined"
  >
    <!-- Apple generic pass -->
    <template v-if="kind === 'apple'">
      <div class="wallet-pass-top">
        <span class="wallet-pass-logo"><BrandMark :size="20" /> kedak</span>
        <span class="wallet-pass-header-field">
          <small>PROFILE</small>
          <strong>
            <SkeletonText v-if="loading" width="4rem" />
            <template v-else>{{ profile?.label ?? 'Main' }}</template>
          </strong>
        </span>
      </div>
      <div class="wallet-pass-primary">
        <span>
          <small>NAME</small>
          <strong>
            <SkeletonText v-if="loading" width="9rem" />
            <template v-else>{{ name }}</template>
          </strong>
        </span>
        <Skeleton v-if="loading" shape="circle" size="64px" class="wallet-pass-thumb-skeleton" />
        <img
          v-else-if="profile?.photoUrl"
          :src="profile.photoUrl"
          alt=""
          class="wallet-pass-thumb"
        />
        <span v-else class="wallet-pass-thumb is-initials" aria-hidden="true">{{
          initialsOf(name)
        }}</span>
      </div>
      <div class="wallet-pass-fields">
        <span>
          <small>TITLE</small>
          <strong
            ><SkeletonText v-if="loading" width="5rem" /><template v-else>{{
              profile?.jobTitle || '—'
            }}</template></strong
          >
        </span>
        <span>
          <small>COMPANY</small>
          <strong
            ><SkeletonText v-if="loading" width="5rem" /><template v-else>{{
              company || '—'
            }}</template></strong
          >
        </span>
      </div>
      <div class="wallet-pass-barcode">
        <QrCode :value="qrValue" :qr-style="qrStyle" :loading="loading" alt="" />
        <small>Scan to connect</small>
      </div>
    </template>

    <!-- Google generic pass -->
    <template v-else>
      <div class="wallet-pass-top">
        <span class="wallet-pass-issuer">
          <span class="wallet-pass-issuer-logo"><BrandMark :size="16" /></span>
          Kedak Connect
        </span>
      </div>
      <div class="wallet-pass-g-header">
        <small>
          <SkeletonText v-if="loading" width="6rem" />
          <template v-else>{{ company || 'Kedak profile' }}</template>
        </small>
        <strong>
          <SkeletonText v-if="loading" width="10rem" />
          <template v-else>{{ name }}</template>
        </strong>
      </div>
      <div class="wallet-pass-fields">
        <span>
          <small>Title</small>
          <strong
            ><SkeletonText v-if="loading" width="5rem" /><template v-else>{{
              profile?.jobTitle || '—'
            }}</template></strong
          >
        </span>
        <span>
          <small>Profile</small>
          <strong
            ><SkeletonText v-if="loading" width="5rem" /><template v-else
              >/@{{ profile?.slug }}</template
            ></strong
          >
        </span>
      </div>
      <div class="wallet-pass-barcode">
        <QrCode :value="qrValue" :qr-style="qrStyle" :loading="loading" alt="" />
      </div>
      <div class="wallet-pass-hero">
        <Skeleton v-if="loading" shape="circle" size="44px" />
        <img
          v-else-if="profile?.photoUrl"
          :src="profile.photoUrl"
          alt=""
          class="wallet-pass-thumb is-small"
        />
        <span v-else class="wallet-pass-thumb is-small is-initials" aria-hidden="true">{{
          initialsOf(name)
        }}</span>
        <small>Tap to open the profile</small>
      </div>
    </template>
  </figure>
</template>
