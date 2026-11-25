<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import CopyButton from '../../../components/CopyButton.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useUpdateProfile } from '../../../queries/profiles'
import { useSlugCheck } from '../../../queries/sharing'
import { errorMessage, fieldError } from '../../../services/errors'
import { validateSlug } from '../../../services/profiles'
import type { Profile } from '../../../types/network'
import { profileUrl } from '../../../utils/format'

/** The profile URL with copy / open, and inline username editing with a live availability check. */
const props = withDefaults(defineProps<{ profile: Profile | null; loading?: boolean }>(), {
  loading: false,
})

const toast = useToast()
const update = useUpdateProfile()

const editing = ref(false)
const draft = ref('')
const debounced = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
const saveError = ref('')

const url = computed(() => (props.profile ? profileUrl(props.profile.slug) : ''))
const host = computed(() => window.location.host)

const localProblem = computed(() => (draft.value ? validateSlug(draft.value) : ''))
const checkSlug = computed(() =>
  editing.value && !localProblem.value && draft.value !== props.profile?.slug
    ? debounced.value
    : '',
)
const check = useSlugCheck(checkSlug, () => props.profile?.id)

watch(draft, (value) => {
  saveError.value = ''
  clearTimeout(timer)
  timer = setTimeout(() => (debounced.value = value), 350)
})
onBeforeUnmount(() => clearTimeout(timer))

watch(
  () => props.profile?.id,
  () => cancel(),
)

const status = computed<{ tone: 'ok' | 'warn' | 'checking' | 'none'; text: string }>(() => {
  if (!draft.value) return { tone: 'warn', text: 'Enter a username.' }
  if (localProblem.value) return { tone: 'warn', text: localProblem.value }
  if (draft.value === props.profile?.slug)
    return { tone: 'none', text: 'This is your current username.' }
  if (debounced.value !== draft.value || check.isFetching.value) {
    return { tone: 'checking', text: 'Checking availability…' }
  }
  if (check.data.value?.available) return { tone: 'ok', text: 'Available' }
  if (check.data.value)
    return { tone: 'warn', text: check.data.value.problem || 'That username is taken.' }
  return { tone: 'none', text: '' }
})

const canSave = computed(() => status.value.tone === 'ok' && !update.isPending.value)

function start() {
  if (!props.profile) return
  draft.value = props.profile.slug
  debounced.value = props.profile.slug
  saveError.value = ''
  editing.value = true
}

function cancel() {
  editing.value = false
  saveError.value = ''
}

function onInput(value: string) {
  draft.value = value.toLowerCase().replace(/\s+/g, '-')
}

async function save() {
  if (!props.profile || !canSave.value) return
  try {
    await update.mutateAsync({ id: props.profile.id, patch: { slug: draft.value } })
    editing.value = false
    toast.add({
      severity: 'success',
      summary: 'Username saved',
      detail: `/@${draft.value}`,
      life: 2400,
    })
  } catch (error) {
    saveError.value = fieldError(error, 'slug') || errorMessage(error)
  }
}
</script>

<template>
  <div class="sharing-url">
    <p class="sharing-url-display" :aria-busy="loading || undefined">
      <span class="sharing-url-host">{{ host }}</span>
      <strong>
        <SkeletonText v-if="loading || !profile" width="8rem" />
        <template v-else>/@{{ profile.slug }}</template>
      </strong>
    </p>

    <div v-if="!editing" class="connect-inline-actions">
      <CopyButton
        v-if="profile"
        :text="url"
        label="Copy link"
        compact
        @copied="toast.add({ severity: 'success', summary: 'Link copied', life: 2400 })"
      />
      <a
        v-if="profile"
        :href="url"
        target="_blank"
        rel="noopener"
        class="text-link text-link--forward"
      >
        <span class="text-link-label">Open profile</span>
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
      </a>
      <ActionButton v-if="profile" kind="edit" label="Change username" compact @click="start" />
    </div>

    <form v-else class="sharing-username-form" novalidate @submit.prevent="save">
      <div class="people-field">
        <label for="share-username" class="people-label">Username</label>
        <div class="sharing-username-input">
          <span aria-hidden="true">/@</span>
          <InputText
            id="share-username"
            :model-value="draft"
            :invalid="status.tone === 'warn' || Boolean(saveError)"
            autocomplete="off"
            spellcheck="false"
            maxlength="40"
            aria-describedby="share-username-status"
            @update:model-value="onInput(String($event ?? ''))"
          />
        </div>
        <small
          id="share-username-status"
          class="sharing-slug-status"
          :class="`is-${status.tone}`"
          role="status"
        >
          <i
            v-if="status.tone !== 'none' && status.text"
            :class="{
              'pi pi-check-circle': status.tone === 'ok',
              'pi pi-exclamation-circle': status.tone === 'warn',
              'pi pi-clock': status.tone === 'checking',
            }"
            aria-hidden="true"
          ></i>
          {{ status.text }}
        </small>
        <small v-if="saveError" class="ops-field-error" role="alert">{{ saveError }}</small>
      </div>
      <p class="settings-note sharing-note-tight">
        <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
        <span>
          Printed QR codes and links with the old username stop working. Kedak NFC cards keep
          working: they redirect to whichever profile you choose.
        </span>
      </p>
      <div class="connect-inline-actions">
        <ActionButton kind="save" :loading="update.isPending.value" :disabled="!canSave" compact />
        <ActionButton kind="cancel" compact @click="cancel" />
      </div>
    </form>
  </div>
</template>
