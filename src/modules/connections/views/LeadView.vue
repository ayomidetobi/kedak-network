<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useConvertLead, useDeleteLead, useLead, useUpdateLeadStatus } from '../../../queries/leads'
import { useProfiles } from '../../../queries/profiles'
import { errorMessage } from '../../../services/errors'
import { LEAD_STATUSES } from '../../../services/leads'
import type { LeadStatus } from '../../../types/network'
import { confirmAction, formatDateTime } from '../../../utils/format'
import StatusBadge from '../components/StatusBadge.vue'

/** One lead: what they sent, status, save to contacts, reply and delete. */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = computed(() => String(route.params.id))
const lead = useLead(id)
const profiles = useProfiles()
const updateStatus = useUpdateLeadStatus()
const convert = useConvertLead()
const remove = useDeleteLead()
const actionError = ref<unknown>(null)

const data = computed(() => lead.data.value ?? null)
const loading = computed(() => lead.isPending.value)
const profile = computed(
  () => profiles.data.value?.find((item) => item.id === data.value?.profileId) ?? null,
)
const statusOptions = LEAD_STATUSES.filter((item) => item.value !== 'converted')

const details = computed(() => [
  {
    label: 'Email',
    icon: 'pi pi-envelope',
    text: data.value?.email,
    href: data.value?.email ? `mailto:${data.value.email}` : '',
  },
  {
    label: 'Phone',
    icon: 'pi pi-phone',
    text: data.value?.phone,
    href: data.value?.phone ? `tel:${data.value.phone.replace(/\s+/g, '')}` : '',
  },
  { label: 'Company', icon: 'pi pi-building', text: data.value?.company, href: '' },
  { label: 'Job title', icon: 'pi pi-briefcase', text: data.value?.jobTitle, href: '' },
])

const replyHref = computed(() => {
  if (!data.value) return ''
  const first = data.value.fullName.split(' ')[0] ?? ''
  const subject = encodeURIComponent('Great to connect')
  const body = encodeURIComponent(`Hi ${first},\n\nThanks for sharing your details. `)
  return `mailto:${data.value.email}?subject=${subject}&body=${body}`
})

async function setStatus(status: LeadStatus) {
  if (!data.value || data.value.status === status) return
  actionError.value = null
  try {
    await updateStatus.mutateAsync({ id: id.value, status })
    toast.add({
      severity: 'success',
      summary: `Marked as ${LEAD_STATUSES.find((s) => s.value === status)?.label.toLowerCase()}`,
      life: 2400,
    })
  } catch (error) {
    actionError.value = error
  }
}

async function saveToContacts() {
  actionError.value = null
  try {
    await convert.mutateAsync(id.value)
    toast.add({ severity: 'success', summary: 'Saved to contacts', life: 2400 })
  } catch (error) {
    actionError.value = error
  }
}

async function deleteLead() {
  if (!data.value) return
  const message = data.value.contactId
    ? `Delete the lead from ${data.value.fullName}? The saved contact stays.`
    : `Delete the lead from ${data.value.fullName}? This can’t be undone.`
  if (!confirmAction(message)) return
  try {
    await remove.mutateAsync(id.value)
    toast.add({ severity: 'success', summary: 'Lead deleted', life: 2400 })
    await router.push({ name: 'leads' })
  } catch (error) {
    actionError.value = error
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <TextLink :to="{ name: 'leads' }" direction="back" class="conn-back">All leads</TextLink>

    <NoticePanel
      v-if="lead.error.value"
      title="This lead couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(lead.error.value) }}
      <template #actions><TextLink :to="{ name: 'leads' }">All leads</TextLink></template>
    </NoticePanel>

    <template v-else>
      <header class="order-header connect-page-header conn-person-header">
        <PersonAvatar :name="data?.fullName" size="large" :loading="loading" />
        <div class="conn-person-title">
          <p class="eyebrow">KEDAK CONNECT / LEADS</p>
          <h1 class="page-title">
            <SkeletonText v-if="loading" width="12rem" />
            <template v-else>{{ data?.fullName }}.</template>
          </h1>
          <p class="intro-copy">
            <SkeletonText v-if="loading" width="14rem" />
            <template v-else>Shared their details {{ formatDateTime(data?.createdAt) }}</template>
          </p>
        </div>
        <StatusBadge :status="data?.status" :loading="loading" />
      </header>

      <p v-if="actionError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(actionError) }}
      </p>

      <div class="order-layout conn-detail-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="lead-message-title">
            <h2 id="lead-message-title">Message</h2>
            <blockquote v-if="loading || data?.message" class="conn-quote">
              <SkeletonText v-if="loading" width="18rem" />
              <template v-else>{{ data?.message }}</template>
            </blockquote>
            <p v-else class="conn-muted">No message, just their details.</p>
          </section>

          <section class="info-card ops-panel" aria-labelledby="lead-details-title">
            <h2 id="lead-details-title">Submitted details</h2>
            <dl class="conn-facts">
              <div v-for="item in details" :key="item.label">
                <dt><i :class="item.icon" aria-hidden="true"></i> {{ item.label }}</dt>
                <dd>
                  <SkeletonText v-if="loading" width="9rem" />
                  <a v-else-if="item.text && item.href" :href="item.href">{{ item.text }}</a>
                  <template v-else-if="item.text">{{ item.text }}</template>
                  <span v-else class="conn-muted">Not shared</span>
                </dd>
              </div>
              <div>
                <dt><i class="pi pi-id-card" aria-hidden="true"></i> Profile</dt>
                <dd>
                  <SkeletonText v-if="loading || profiles.isPending.value" width="8rem" />
                  <template v-else-if="profile"
                    >{{ profile.label }} (/@{{ profile.slug }})</template
                  >
                  <span v-else class="conn-muted">Deleted profile</span>
                </dd>
              </div>
              <div>
                <dt><i class="pi pi-calendar" aria-hidden="true"></i> Received</dt>
                <dd>
                  <SkeletonText v-if="loading" width="8rem" />
                  <template v-else>{{ formatDateTime(data?.createdAt) }}</template>
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel" aria-labelledby="lead-next-title">
            <h2 id="lead-next-title">Follow up</h2>
            <template v-if="data?.contactId">
              <p class="settings-note">
                <i class="pi pi-check-circle" aria-hidden="true"></i>
                <span>Saved to your contacts.</span>
              </p>
              <div class="connect-inline-actions">
                <Button
                  as="router-link"
                  :to="{ name: 'contact', params: { id: data.contactId } }"
                  class="kedak-action conn-auto-button"
                  icon="pi pi-user"
                  label="Open contact"
                />
                <a v-if="data.email" :href="replyHref" class="text-link text-link--forward">
                  <span class="text-link-label">Reply by email</span>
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
              </div>
            </template>
            <template v-else>
              <p class="conn-panel-copy">Save them to contacts to add tags and private notes.</p>
              <div class="connect-inline-actions">
                <Button
                  class="kedak-action conn-auto-button"
                  icon="pi pi-user-plus"
                  label="Save to contacts"
                  :disabled="loading"
                  :loading="convert.isPending.value"
                  @click="saveToContacts"
                />
                <a v-if="data?.email" :href="replyHref" class="text-link text-link--forward">
                  <span class="text-link-label">Reply by email</span>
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
              </div>
            </template>
          </section>

          <section class="info-card ops-panel" aria-labelledby="lead-status-title">
            <h2 id="lead-status-title">Status</h2>
            <div class="conn-segmented" role="radiogroup" aria-labelledby="lead-status-title">
              <button
                v-for="option in statusOptions"
                :key="option.value"
                type="button"
                role="radio"
                class="conn-segment"
                :class="{ 'is-active': data?.status === option.value }"
                :aria-checked="data?.status === option.value"
                :disabled="loading || updateStatus.isPending.value || data?.status === 'converted'"
                @click="setStatus(option.value)"
              >
                {{ option.label }}
              </button>
            </div>
            <p v-if="data?.status === 'converted'" class="settings-note">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              <span>This lead is saved to contacts, so its status is final.</span>
            </p>
          </section>

          <section class="info-card ops-panel" aria-labelledby="lead-danger-title">
            <h2 id="lead-danger-title">Remove</h2>
            <ActionButton
              kind="delete"
              label="Delete lead"
              class="person-danger-soft"
              :disabled="loading"
              :loading="remove.isPending.value"
              @click="deleteLead"
            />
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
