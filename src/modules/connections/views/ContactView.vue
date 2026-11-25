<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useContact, useDeleteContact, useTags, useUpdateContact } from '../../../queries/contacts'
import { useProfiles } from '../../../queries/profiles'
import { CONTACT_SOURCES, toVCard } from '../../../services/contacts'
import { errorMessage } from '../../../services/errors'
import { downloadFile } from '../../../utils/clipboard'
import { confirmAction, formatDate } from '../../../utils/format'
import ActivityTimeline, { type ActivityItem } from '../components/ActivityTimeline.vue'
import NotesPanel from '../components/NotesPanel.vue'
import TagPicker from '../components/TagPicker.vue'

/** One contact: actions, details, tags, private notes, source and activity. */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = computed(() => String(route.params.id))
const contact = useContact(id)
const tags = useTags()
const profiles = useProfiles()
const update = useUpdateContact()
const remove = useDeleteContact()
const actionError = ref<unknown>(null)

const data = computed(() => contact.data.value ?? null)
const loading = computed(() => contact.isPending.value)
const subtitle = computed(() =>
  data.value ? [data.value.jobTitle, data.value.company].filter(Boolean).join(' · ') : '',
)
const source = computed(() => CONTACT_SOURCES.find((item) => item.value === data.value?.source))
const profile = computed(
  () => profiles.data.value?.find((item) => item.id === data.value?.profileId) ?? null,
)

const details = computed(() => {
  const value = data.value
  return [
    {
      label: 'Email',
      icon: 'pi pi-envelope',
      text: value?.email,
      href: value?.email ? `mailto:${value.email}` : '',
    },
    {
      label: 'Phone',
      icon: 'pi pi-phone',
      text: value?.phone,
      href: value?.phone ? `tel:${value.phone.replace(/\s+/g, '')}` : '',
    },
    { label: 'Company', icon: 'pi pi-building', text: value?.company, href: '' },
    { label: 'Job title', icon: 'pi pi-briefcase', text: value?.jobTitle, href: '' },
    { label: 'Website', icon: 'pi pi-globe', text: value?.website, href: value?.website ?? '' },
    { label: 'Location', icon: 'pi pi-map-marker', text: value?.location, href: '' },
  ]
})

const activity = computed<ActivityItem[]>(() => {
  const value = data.value
  if (!value) return []
  const items: ActivityItem[] = [
    {
      id: 'created',
      icon: source.value?.icon ?? 'pi pi-user-plus',
      title: `Added (${source.value?.label ?? 'contact'})`,
      at: value.createdAt,
    },
    ...value.notes.map((note) => ({
      id: note.id,
      icon: 'pi pi-pencil',
      title: 'Note added',
      at: note.createdAt,
    })),
  ]
  if (
    value.updatedAt !== value.createdAt &&
    !value.notes.some((note) => note.createdAt === value.updatedAt)
  ) {
    items.push({ id: 'updated', icon: 'pi pi-sync', title: 'Details updated', at: value.updatedAt })
  }
  return items.sort((a, b) => b.at.localeCompare(a.at))
})

async function toggleFavourite() {
  if (!data.value) return
  actionError.value = null
  const favourite = !data.value.favourite
  try {
    await update.mutateAsync({ id: id.value, patch: { favourite } })
    toast.add({
      severity: 'success',
      summary: favourite ? 'Added to favourites' : 'Removed from favourites',
      life: 2400,
    })
  } catch (error) {
    actionError.value = error
  }
}

const savingTags = ref(false)
const tagIds = computed({
  get: () => data.value?.tagIds ?? [],
  set: async (next: string[]) => {
    savingTags.value = true
    actionError.value = null
    try {
      await update.mutateAsync({ id: id.value, patch: { tagIds: next } })
      toast.add({ severity: 'success', summary: 'Tags updated', life: 2400 })
    } catch (error) {
      actionError.value = error
    } finally {
      savingTags.value = false
    }
  },
})

function downloadVCard() {
  if (!data.value) return
  const name = data.value.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'contact'
  downloadFile(`${name}.vcf`, toVCard(data.value), 'text/vcard;charset=utf-8')
}

async function deleteContact() {
  if (!data.value) return
  if (
    !confirmAction(
      `Delete ${data.value.fullName}? Their notes are deleted too. This can’t be undone.`,
    )
  )
    return
  try {
    await remove.mutateAsync(id.value)
    toast.add({ severity: 'success', summary: 'Contact deleted', life: 2400 })
    await router.push({ name: 'contacts' })
  } catch (error) {
    actionError.value = error
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <TextLink :to="{ name: 'contacts' }" direction="back" class="conn-back">All contacts</TextLink>

    <NoticePanel
      v-if="contact.error.value"
      title="This contact couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(contact.error.value) }}
      <template #actions><TextLink :to="{ name: 'contacts' }">All contacts</TextLink></template>
    </NoticePanel>

    <template v-else>
      <header class="order-header connect-page-header conn-person-header">
        <PersonAvatar
          :name="data?.fullName"
          :photo-url="data?.photoUrl"
          size="large"
          :loading="loading"
        />
        <div class="conn-person-title">
          <p class="eyebrow">KEDAK CONNECT / CONTACTS</p>
          <h1 class="page-title">
            <SkeletonText v-if="loading" width="12rem" />
            <template v-else>{{ data?.fullName }}.</template>
          </h1>
          <p class="intro-copy">
            <SkeletonText v-if="loading" width="14rem" />
            <template v-else>{{ subtitle || 'No title or company yet' }}</template>
          </p>
        </div>
        <button
          type="button"
          class="conn-fav-toggle"
          :class="{
            'is-active': data?.favourite,
            'is-loading': update.isPending.value && !savingTags,
          }"
          :aria-pressed="Boolean(data?.favourite)"
          :disabled="loading"
          @click="toggleFavourite"
        >
          <i :class="data?.favourite ? 'pi pi-star-fill' : 'pi pi-star'" aria-hidden="true"></i>
          {{ data?.favourite ? 'Favourite' : 'Add to favourites' }}
        </button>
      </header>

      <div class="conn-action-row" aria-label="Contact actions" role="group">
        <ActionButton
          v-if="data?.phone"
          kind="edit"
          as="a"
          :href="`tel:${data.phone.replace(/\s+/g, '')}`"
          icon="pi pi-phone"
          label="Call"
          compact
        />
        <ActionButton
          v-if="data?.email"
          kind="edit"
          as="a"
          :href="`mailto:${data.email}`"
          icon="pi pi-envelope"
          label="Email"
          compact
        />
        <ActionButton
          v-if="data?.website"
          kind="edit"
          as="a"
          :href="data.website"
          target="_blank"
          rel="noopener"
          icon="pi pi-globe"
          label="Website"
          compact
        />
        <ActionButton
          kind="edit"
          icon="pi pi-download"
          label="vCard"
          compact
          :disabled="!data"
          @click="downloadVCard"
        />
        <ActionButton
          kind="edit"
          label="Edit"
          compact
          :disabled="!data"
          @click="router.push({ name: 'contact-edit', params: { id } })"
        />
        <ActionButton
          kind="delete"
          compact
          class="person-danger-soft"
          :disabled="!data"
          :loading="remove.isPending.value"
          @click="deleteContact"
        />
      </div>
      <p v-if="actionError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(actionError) }}
      </p>

      <div class="order-layout conn-detail-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="contact-details-title">
            <h2 id="contact-details-title">Details</h2>
            <dl class="conn-facts">
              <div v-for="item in details" :key="item.label">
                <dt><i :class="item.icon" aria-hidden="true"></i> {{ item.label }}</dt>
                <dd>
                  <SkeletonText v-if="loading" width="9rem" />
                  <a
                    v-else-if="item.text && item.href"
                    :href="item.href"
                    :target="item.label === 'Website' ? '_blank' : undefined"
                    rel="noopener"
                    >{{ item.text }}</a
                  >
                  <template v-else-if="item.text">{{ item.text }}</template>
                  <span v-else class="conn-muted">Not added</span>
                </dd>
              </div>
            </dl>
          </section>

          <NotesPanel :contact-id="id" :notes="data?.notes ?? []" :loading="loading" />
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel" aria-labelledby="contact-tags-title">
            <div class="connect-card-head">
              <h2 id="contact-tags-title">Tags</h2>
              <TextLink :to="{ name: 'tags' }">Manage tags</TextLink>
            </div>
            <TagPicker
              v-model="tagIds"
              :tags="tags.data.value ?? []"
              :loading="tags.isPending.value || loading"
              :busy="savingTags"
              id-prefix="contact-tag"
            />
          </section>

          <section class="info-card ops-panel" aria-labelledby="contact-source-title">
            <h2 id="contact-source-title">Where they came from</h2>
            <dl class="conn-facts is-stacked">
              <div>
                <dt>Source</dt>
                <dd>
                  <SkeletonText v-if="loading" width="7rem" />
                  <template v-else
                    ><i :class="source?.icon" aria-hidden="true"></i> {{ source?.label }}</template
                  >
                </dd>
              </div>
              <div>
                <dt>Profile</dt>
                <dd>
                  <SkeletonText v-if="loading || profiles.isPending.value" width="8rem" />
                  <template v-else-if="profile"
                    >{{ profile.label }} (/@{{ profile.slug }})</template
                  >
                  <span v-else class="conn-muted">Not linked to a profile</span>
                </dd>
              </div>
              <div>
                <dt>Added</dt>
                <dd>
                  <SkeletonText v-if="loading" width="6rem" />
                  <template v-else>{{ formatDate(data?.createdAt) }}</template>
                </dd>
              </div>
            </dl>
          </section>

          <section class="info-card ops-panel" aria-labelledby="contact-activity-title">
            <h2 id="contact-activity-title">Activity</h2>
            <ActivityTimeline :items="activity" :loading="loading" />
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
