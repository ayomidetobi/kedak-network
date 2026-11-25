<script setup lang="ts">
import { computed } from 'vue'
import type { CardStyle, CardTone, CompanyProfile } from '../../../../types/network'
import { displayHost } from '../../utils'
import CardDecor from './CardDecor.vue'

/**
 * Company card on the public profile: logo tile, name, industry and size, description and a
 * website pill. Same tone and design as the profile card (`bc-*` classes in profiles.css).
 */
const props = defineProps<{
  company: CompanyProfile
  tone: CardTone
  design: CardStyle
}>()
const emit = defineEmits<{ link: [linkId: string] }>()

const facts = computed(() =>
  [props.company.industry, props.company.size].filter(Boolean).join(' · '),
)
</script>

<template>
  <div class="pp-company-card bc-card" :class="[`is-${props.tone}`, `is-${props.design}`]">
    <CardDecor v-if="props.design !== 'neu'" :corner="false" />
    <div class="pp-company-head">
      <span class="pp-company-logo bc-tile">
        <img v-if="company.logoUrl" :src="company.logoUrl" :alt="`${company.name} logo`" />
        <i v-else class="pi pi-building" aria-hidden="true"></i>
      </span>
      <div class="pp-company-title">
        <strong>{{ company.name }}</strong>
        <small v-if="facts">{{ facts }}</small>
      </div>
    </div>
    <p v-if="company.description" class="pp-company-text">{{ company.description }}</p>
    <p v-if="company.address" class="pp-company-text pp-company-address">
      <i class="pi pi-map-marker" aria-hidden="true"></i><span>{{ company.address }}</span>
    </p>
    <a
      v-if="company.website"
      class="pp-company-site bc-tile"
      :href="company.website"
      target="_blank"
      rel="noopener"
      @click="emit('link', 'company-website')"
    >
      <i class="pi pi-globe" aria-hidden="true"></i>
      <span>{{ displayHost(company.website) }}</span>
      <i class="pi pi-arrow-up-right" aria-hidden="true"></i>
    </a>
  </div>
</template>
