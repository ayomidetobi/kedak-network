<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../../components/ActionButton.vue'
import { errorMessage } from '../../../../services/errors'
import { confirmAction, formatBytes } from '../../../../utils/format'
import {
  useAddProductImage,
  useRemoveProductImage,
  useUpdateProductImage,
} from '../../queries/shop'
import { PRODUCT_LIMITS, type StaffProduct } from '../../services/shop'

/**
 * A product's photos: upload (png/jpeg/webp, 5 MB, max 8), alt text, order (first = cover)
 * and remove. Read-only without `canEdit`.
 */
const props = defineProps<{ product: StaffProduct; canEdit: boolean }>()
const toast = useToast()
const TYPES = ['image/png', 'image/jpeg', 'image/webp']

const alts = reactive<Record<number, string>>({})
watch(
  () => props.product.images,
  (images) => {
    for (const image of images) alts[image.id] = image.alt
  },
  { immediate: true },
)

const input = ref<HTMLInputElement | null>(null)
const newAlt = ref('')
const error = ref('')
const add = useAddProductImage()
const update = useUpdateProductImage()
const remove = useRemoveProductImage()

async function onFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return
  error.value = ''
  if (!TYPES.includes(file.type)) {
    error.value = 'Use a PNG, JPEG or WebP image.'
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    error.value = `That file is ${formatBytes(file.size)}. The limit is 5 MB.`
    return
  }
  try {
    await add.mutateAsync({ slug: props.product.slug, file, alt: newAlt.value.trim() })
    newAlt.value = ''
    toast.add({ severity: 'success', summary: 'Photo added', life: 2400 })
  } catch (cause) {
    error.value = errorMessage(cause, 'The photo couldn’t upload.')
  }
}

async function saveAlt(id: number) {
  const current = props.product.images.find((image) => image.id === id)
  const alt = (alts[id] ?? '').trim()
  if (!current || current.alt === alt) return
  error.value = ''
  try {
    await update.mutateAsync({ slug: props.product.slug, id, alt })
    toast.add({ severity: 'success', summary: 'Alt text saved', life: 2400 })
  } catch (cause) {
    error.value = errorMessage(cause, 'The alt text couldn’t be saved.')
  }
}

async function move(id: number, position: number) {
  error.value = ''
  try {
    await update.mutateAsync({ slug: props.product.slug, id, position })
  } catch (cause) {
    error.value = errorMessage(cause, 'The photo couldn’t be moved.')
  }
}

async function onRemove(id: number) {
  if (!confirmAction('Remove this photo from the product? It can’t be undone.')) return
  error.value = ''
  try {
    await remove.mutateAsync({ slug: props.product.slug, id })
    toast.add({ severity: 'success', summary: 'Photo removed', life: 2400 })
  } catch (cause) {
    error.value = errorMessage(cause, 'The photo couldn’t be removed.')
  }
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-shop-images-title">
    <div class="ops-panel-head">
      <h2 id="ops-shop-images-title">Photos</h2>
      <small class="ops-shop-count"
        >{{ props.product.images.length }} of {{ PRODUCT_LIMITS.images }}</small
      >
    </div>
    <ul v-if="props.product.images.length" class="ops-shop-images">
      <li v-for="(image, index) in props.product.images" :key="image.id" class="ops-shop-image">
        <img :src="image.url" :alt="image.alt || `Photo ${index + 1}`" />
        <div class="ops-shop-image-body">
          <span v-if="index === 0" class="ops-badge is-info"
            ><i class="pi pi-star" aria-hidden="true"></i>Cover</span
          >
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                :id="`image-alt-${image.id}`"
                v-model="alts[image.id]"
                :maxlength="PRODUCT_LIMITS.imageAlt"
                :disabled="!props.canEdit"
                @blur="saveAlt(image.id)"
                @keydown.enter.prevent="saveAlt(image.id)"
              />
              <label :for="`image-alt-${image.id}`">Alt text</label>
            </FloatLabel>
          </div>
          <div v-if="props.canEdit" class="ops-shop-image-actions">
            <button
              type="button"
              class="ops-icon-button"
              :disabled="index === 0 || update.isPending.value"
              :aria-label="`Move photo ${index + 1} earlier`"
              @click="move(image.id, index - 1)"
            >
              <i class="pi pi-arrow-up" aria-hidden="true"></i>
            </button>
            <button
              type="button"
              class="ops-icon-button"
              :disabled="index === props.product.images.length - 1 || update.isPending.value"
              :aria-label="`Move photo ${index + 1} later`"
              @click="move(image.id, index + 1)"
            >
              <i class="pi pi-arrow-down" aria-hidden="true"></i>
            </button>
            <ActionButton
              kind="delete"
              label="Remove"
              compact
              class="person-danger-soft"
              :disabled="remove.isPending.value"
              @click="onRemove(image.id)"
            />
          </div>
        </div>
      </li>
    </ul>
    <p v-else class="settings-note">
      <i class="pi pi-image" aria-hidden="true"></i><span>No photos yet.</span>
    </p>

    <div
      v-if="props.canEdit && props.product.images.length < PRODUCT_LIMITS.images"
      class="ops-shop-upload"
    >
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText id="new-image-alt" v-model="newAlt" :maxlength="PRODUCT_LIMITS.imageAlt" />
          <label for="new-image-alt">Alt text for the new photo</label>
        </FloatLabel>
      </div>
      <input
        ref="input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        class="visually-hidden"
        aria-label="Photo file"
        tabindex="-1"
        @change="onFile"
      />
      <Button
        type="button"
        class="kedak-outline-action"
        severity="secondary"
        outlined
        icon="pi pi-upload"
        label="Upload photo"
        :loading="add.isPending.value"
        @click="input?.click()"
      />
    </div>
    <p v-if="error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ error }}</span>
    </p>
  </section>
</template>
