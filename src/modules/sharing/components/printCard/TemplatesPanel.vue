<script setup lang="ts">
import { computed } from 'vue'
import type { CardProfileData, PrintCardDesign, TemplateKey } from '../../utils/printCard/design'
import type { CardAssets } from '../../utils/printCard/render'
import { applyTemplate, CARD_TEMPLATES } from '../../utils/printCard/templates'
import PrintCardCanvas from './PrintCardCanvas.vue'

/**
 * Template picker: each thumbnail is the user's own front side in that template's style (without
 * a background image, so the styles can be told apart; applying a template keeps the image).
 */
const props = defineProps<{
  design: PrintCardDesign
  data: CardProfileData
  assets: CardAssets
}>()
const emit = defineEmits<{ select: [key: TemplateKey] }>()

const previews = computed(() =>
  CARD_TEMPLATES.map((template) => {
    const design = applyTemplate(props.design, template.key)
    design.front.image = null
    return { template, design }
  }),
)
</script>

<template>
  <div class="print-templates" role="radiogroup" aria-label="Templates">
    <button
      v-for="preview in previews"
      :key="preview.template.key"
      type="button"
      role="radio"
      class="print-template"
      :class="{ 'is-active': design.template === preview.template.key }"
      :aria-checked="design.template === preview.template.key"
      @click="emit('select', preview.template.key)"
    >
      <span class="print-template-frame">
        <PrintCardCanvas
          :design="preview.design"
          :data="data"
          :assets="{ ...assets, front: null }"
          side="front"
          :width="150"
          label=""
          aria-hidden="true"
        />
      </span>
      <strong>{{ preview.template.label }}</strong>
      <small>{{ preview.template.description }}</small>
    </button>
  </div>
  <p class="settings-note">
    <i class="pi pi-info-circle" aria-hidden="true"></i>
    <span>Templates change the look only. Your details, images and QR choices stay.</span>
  </p>
</template>
