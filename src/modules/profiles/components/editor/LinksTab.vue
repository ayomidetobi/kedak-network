<script setup lang="ts">
import type { Profile } from '../../../../types/network'
import CustomLinksEditor from '../CustomLinksEditor.vue'
import SocialLinksEditor from '../SocialLinksEditor.vue'

/** Links: social profiles and custom buttons. */
defineProps<{ errors: Record<string, string> }>()
const model = defineModel<Profile>({ required: true })
</script>

<template>
  <div class="connect-stack">
    <section class="info-card ops-panel" aria-labelledby="links-social">
      <h2 id="links-social">Social profiles</h2>
      <p class="profiles-section-intro">
        Type a username (@name) or paste the full link. WhatsApp takes a phone number.
      </p>
      <SocialLinksEditor v-model="model.socialLinks" :errors="errors" />
    </section>
    <section class="info-card ops-panel" aria-labelledby="links-custom">
      <h2 id="links-custom">Custom links</h2>
      <p class="profiles-section-intro">
        Buttons for your booking page, shop, portfolio or anything else.
      </p>
      <CustomLinksEditor v-model="model.customLinks" :errors="errors" />
    </section>
  </div>
</template>
