<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useFeatures } from '../../../features/useFeatures'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import {
  useDeleteProfile,
  useDuplicateProfile,
  useProfiles,
  useSetPrimaryProfile,
  useUpdateProfile,
} from '../../../queries/profiles'
import { errorMessage } from '../../../services/errors'
import type { Profile } from '../../../types/network'
import { copyText } from '../../../utils/clipboard'
import { confirmAction, profileUrl } from '../../../utils/format'
import CreateProfileDialog from '../components/CreateProfileDialog.vue'
import ProfileCard from '../components/ProfileCard.vue'

/** My profiles: every profile as a card, with create, duplicate, publish, primary and delete. */
const router = useRouter()
// Plans limit how many profiles an account can have (features/plans.ts).
const features = useFeatures()
const atLimit = computed(() => {
  const limit = features.limit('profiles')
  return features.ready.value && limit !== null && (profiles.data.value?.length ?? 0) >= limit
})
function startCreate() {
  if (atLimit.value) {
    void router.push({ name: 'plans', query: { feature: 'profile.multiple' } })
    return
  }
  creating.value = true
}
const toast = useToast()
const profiles = useProfiles()
const update = useUpdateProfile()
const duplicate = useDuplicateProfile()
const remove = useDeleteProfile()
const primary = useSetPrimaryProfile()

const creating = ref(false)
const busyId = ref<string | null>(null)

function success(summary: string, detail?: string) {
  toast.add({ severity: 'success', summary, detail, life: 2400 })
}
function failure(summary: string, error: unknown) {
  toast.add({ severity: 'error', summary, detail: errorMessage(error), life: 4500 })
}

async function run(profile: Profile, work: () => Promise<void>, failMessage: string) {
  busyId.value = profile.id
  try {
    await work()
  } catch (error) {
    failure(failMessage, error)
  } finally {
    busyId.value = null
  }
}

async function onCopy(profile: Profile) {
  await copyText(profileUrl(profile.slug))
  success('Link copied', profileUrl(profile.slug))
}

function onPrimary(profile: Profile) {
  void run(
    profile,
    async () => {
      await primary.mutateAsync(profile.id)
      success('Primary profile changed', `“${profile.label}” is now shared by default.`)
    },
    'Couldn’t change the primary profile',
  )
}

function onDuplicate(profile: Profile) {
  void run(
    profile,
    async () => {
      const copy = await duplicate.mutateAsync(profile.id)
      success('Profile duplicated', `“${copy.label}” is unpublished until you publish it.`)
    },
    'Couldn’t duplicate the profile',
  )
}

function onPublish(profile: Profile, published: boolean) {
  if (
    !published &&
    !confirmAction(
      `Unpublish “${profile.label}”? Anyone opening its link or tapping a card linked to it will see “not available”.`,
    )
  )
    return
  void run(
    profile,
    async () => {
      await update.mutateAsync({ id: profile.id, patch: { isPublished: published } })
      success(published ? 'Profile published' : 'Profile unpublished')
    },
    published ? 'Couldn’t publish' : 'Couldn’t unpublish',
  )
}

function onDelete(profile: Profile) {
  if (
    !confirmAction(
      `Delete “${profile.label}” (/@${profile.slug})? Its link stops working. This can’t be undone.`,
    )
  )
    return
  void run(
    profile,
    async () => {
      await remove.mutateAsync(profile.id)
      success('Profile deleted')
    },
    'Couldn’t delete the profile',
  )
}

function onCreated(profile: Profile) {
  success('Profile created', `/@${profile.slug}`)
  void router.push({ name: 'profile-edit', params: { id: profile.id } })
}
</script>

<template>
  <main class="journey-main ops-main connect-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / PROFILES"
      title="My profiles."
      intro="Keep separate profiles for work, speaking or side projects. Your primary profile is the one your card and QR code share by default."
    >
      <template #actions>
        <Button
          class="kedak-action"
          :label="atLimit ? 'More profiles' : 'New profile'"
          :icon="atLimit ? 'pi pi-lock' : 'pi pi-plus'"
          :disabled="profiles.isPending.value"
          @click="startCreate"
        />
      </template>
    </PageHeader>

    <NoticePanel
      v-if="profiles.error.value"
      title="Your profiles couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(profiles.error.value) }}
      <template #actions>
        <Button class="kedak-action" label="Try again" @click="profiles.refetch()" />
      </template>
    </NoticePanel>

    <div v-else class="profiles-grid">
      <template v-if="profiles.isPending.value">
        <span class="visually-hidden" role="status">Loading profiles…</span>
        <ProfileCard v-for="n in 2" :key="n" loading />
      </template>
      <template v-else>
        <ProfileCard
          v-for="profile in profiles.data.value"
          :key="profile.id"
          :profile="profile"
          :busy="busyId === profile.id"
          @copy="onCopy"
          @primary="onPrimary"
          @duplicate="onDuplicate"
          @publish="onPublish"
          @delete="onDelete"
        />
        <button type="button" class="profiles-new-card" @click="startCreate">
          <span class="icon-tile" aria-hidden="true"
            ><i :class="atLimit ? 'pi pi-lock' : 'pi pi-plus'"></i
          ></span>
          <strong>{{ atLimit ? 'Need more profiles?' : 'New profile' }}</strong>
          <small>{{
            atLimit
              ? `Your plan includes ${features.limit('profiles')}. Upgrade for more.`
              : 'Start blank or copy one you have.'
          }}</small>
        </button>
      </template>
    </div>

    <CreateProfileDialog
      v-model:visible="creating"
      :profiles="profiles.data.value ?? []"
      @created="onCreated"
    />
  </main>
</template>
