<script setup lang="ts">
import BrandMark from '../../components/BrandMark.vue'
import ProfilePreview from '../../modules/profiles/components/ProfilePreview.vue'
import { exampleProfile } from '../../services/exampleProfile'
import phoneHand560 from '../../assets/hero/phone-hand-560.webp'
import phoneHand960 from '../../assets/hero/phone-hand-960.webp'

/**
 * Hero visual: a real hand-held phone (photo, transparent screen) showing the live public profile
 * (ProfilePreview in phone mode with the /@example profile, rendered at 375px and scaled into the
 * screen, so it always matches the real page and the theme), and the Kedak metal card about to
 * tap it. Decorative: aria-hidden and inert. Styles: marketing.css "Hero art".
 */
const profile = exampleProfile()
</script>

<template>
  <div class="mk-hero-art mk-hero-art--photo" aria-hidden="true">
    <div class="mk-hero-glow"></div>

    <div class="mk-hero-device">
      <div class="mk-hero-screen" inert>
        <div class="mk-hero-screen-view">
          <div class="mk-hero-status">
            <span>9:41</span>
            <span class="mk-hero-status-icons">
              <svg viewBox="0 0 18 12" width="17" height="11">
                <rect x="0" y="8" width="3" height="4" rx="1" />
                <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
                <rect x="10" y="3" width="3" height="9" rx="1" />
                <rect x="15" y="0" width="3" height="12" rx="1" />
              </svg>
              <svg viewBox="0 0 16 12" width="15" height="11">
                <path
                  d="M8 2.2c2.3 0 4.4.9 6 2.4l1.3-1.4A10.4 10.4 0 0 0 8 .3 10.4 10.4 0 0 0 .7 3.2L2 4.6a8.6 8.6 0 0 1 6-2.4Zm0 3.7c1.3 0 2.5.5 3.4 1.3l1.3-1.4A6.8 6.8 0 0 0 8 4a6.8 6.8 0 0 0-4.7 1.8l1.3 1.4C5.5 6.4 6.7 5.9 8 5.9Zm0 3.6c.5 0 .9.2 1.2.5L8 11.3 6.8 10c.3-.3.7-.5 1.2-.5Z"
                />
              </svg>
              <span class="mk-hero-battery"><span></span></span>
            </span>
          </div>
          <ProfilePreview :profile="profile" phone>
            <template #tools>
              <span class="pp-icon-button"><i class="pi pi-share-alt"></i></span>
              <span class="pp-icon-button"><i class="pi pi-moon"></i></span>
            </template>
          </ProfilePreview>
        </div>
      </div>
      <img
        class="mk-hero-photo"
        :src="phoneHand960"
        :srcset="`${phoneHand560} 560w, ${phoneHand960} 960w`"
        sizes="(max-width: 479px) 300px, 440px"
        width="960"
        height="1277"
        alt=""
        fetchpriority="high"
        decoding="async"
      />

      <div class="mk-tap-waves">
        <span></span>
        <span></span>
        <span></span>
      </div>

      <div class="mk-nfc-card">
        <div class="mk-nfc-card-art">
          <svg viewBox="0 0 320 112" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id="mk-copper-sphere" cx="35%" cy="30%" r="75%">
                <stop offset="0" stop-color="#ffe2c8" />
                <stop offset="0.28" stop-color="#e3925f" />
                <stop offset="0.62" stop-color="#a24b1f" />
                <stop offset="1" stop-color="#3d1a09" />
              </radialGradient>
              <radialGradient id="mk-pearl-sphere" cx="35%" cy="30%" r="75%">
                <stop offset="0" stop-color="#ffffff" />
                <stop offset="0.4" stop-color="#d9d6d2" />
                <stop offset="0.8" stop-color="#7d7873" />
                <stop offset="1" stop-color="#3b3835" />
              </radialGradient>
              <radialGradient id="mk-graphite-sphere" cx="35%" cy="28%" r="80%">
                <stop offset="0" stop-color="#76706b" />
                <stop offset="0.35" stop-color="#2f2b28" />
                <stop offset="1" stop-color="#0c0b0a" />
              </radialGradient>
              <linearGradient id="mk-copper-line" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#f4c7a3" />
                <stop offset="0.5" stop-color="#c4622d" />
                <stop offset="1" stop-color="#f0b48b" />
              </linearGradient>
              <pattern
                id="mk-stripes"
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-28)"
              >
                <rect width="7" height="7" fill="#3a2418" />
                <rect width="3.4" height="7" fill="#e7a173" />
              </pattern>
              <radialGradient id="mk-stripe-shade" cx="35%" cy="30%" r="75%">
                <stop offset="0" stop-color="#fff" stop-opacity="0.45" />
                <stop offset="0.55" stop-color="#000" stop-opacity="0" />
                <stop offset="1" stop-color="#000" stop-opacity="0.6" />
              </radialGradient>
              <radialGradient id="mk-art-light" cx="70%" cy="20%" r="80%">
                <stop offset="0" stop-color="#4a3a30" />
                <stop offset="1" stop-color="#151312" />
              </radialGradient>
            </defs>
            <rect width="320" height="112" fill="url(#mk-art-light)" />
            <polygon
              points="96,104 214,10 300,104"
              fill="none"
              stroke="url(#mk-copper-line)"
              stroke-width="1.6"
            />
            <ellipse
              cx="250"
              cy="34"
              rx="26"
              ry="9"
              fill="none"
              stroke="url(#mk-copper-line)"
              stroke-width="2.4"
              transform="rotate(-18 250 34)"
            />
            <circle cx="208" cy="70" r="40" fill="url(#mk-graphite-sphere)" />
            <circle cx="152" cy="40" r="25" fill="url(#mk-stripes)" />
            <circle cx="152" cy="40" r="25" fill="url(#mk-stripe-shade)" />
            <circle cx="268" cy="78" r="22" fill="url(#mk-pearl-sphere)" />
            <circle cx="118" cy="88" r="15" fill="url(#mk-copper-sphere)" />
            <circle cx="282" cy="18" r="8" fill="url(#mk-copper-sphere)" />
            <circle cx="64" cy="30" r="4" fill="url(#mk-copper-sphere)" />
            <circle cx="182" cy="18" r="3" fill="#f4c7a3" opacity="0.8" />
          </svg>
        </div>
        <div class="mk-nfc-card-band">
          <span class="mk-nfc-card-brand">
            <BrandMark :size="20" />
            <span>Kedak</span>
          </span>
          <span class="mk-nfc-card-chip">
            <svg viewBox="0 0 24 24" width="14" height="14">
              <path
                d="M7.5 7.8a6 6 0 0 1 0 8.4M11 5.3a9.6 9.6 0 0 1 0 13.4M14.5 2.8a13.2 13.2 0 0 1 0 18.4"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
            <small>NFC</small>
          </span>
        </div>
      </div>
    </div>

    <div class="mk-float mk-float--lead">
      <span class="mk-float-icon"><i class="pi pi-user-plus"></i></span>
      <span>
        <strong>New contact</strong>
        <small>Ana Pereira shared her details</small>
      </span>
    </div>
    <div class="mk-float mk-float--tap">
      <span class="mk-float-icon is-copper"><i class="pi pi-wifi"></i></span>
      <span>
        <strong>Card tapped</strong>
        <small>Profile opened, no app</small>
      </span>
    </div>
  </div>
</template>
