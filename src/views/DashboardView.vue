<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import CopyButton from '../components/CopyButton.vue'
import EmptyState from '../components/EmptyState.vue'
import NoticePanel from '../components/NoticePanel.vue'
import PageHeader from '../components/PageHeader.vue'
import PersonAvatar from '../components/PersonAvatar.vue'
import StatTile from '../components/StatTile.vue'
import TextLink from '../components/TextLink.vue'
import SkeletonRows from '../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../components/skeletons/SkeletonText.vue'
import { useContacts } from '../queries/contacts'
import { useLeads } from '../queries/leads'
import { useProfiles } from '../queries/profiles'
import { errorMessage } from '../services/errors'
import { useAuthStore } from '../stores/auth'
import { formatRelative, profileUrl } from '../utils/format'

/** Home: how the network is doing, what to set up next, and the newest leads. */
const auth = useAuthStore()
const profiles = useProfiles()
const contacts = useContacts({})
const leads = useLeads({})

const primary = computed(() => profiles.data.value?.find((profile) => profile.isPrimary) ?? null)
const newLeads = computed(() => (leads.data.value ?? []).filter((lead) => lead.status === 'new'))
const recentLeads = computed(() => (leads.data.value ?? []).slice(0, 5))
const loadError = computed(() => profiles.error.value ?? contacts.error.value ?? leads.error.value)

const greeting = computed(() => {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
})

/** Setup checklist from the primary profile (all done = hidden). */
const checklist = computed(() => {
  const profile = primary.value
  if (!profile) return []
  return [
    { done: Boolean(profile.photoUrl), label: 'Add a profile photo', to: { name: 'profile-edit', params: { id: profile.id } } },
    { done: profile.bio.trim().length > 0 && profile.jobTitle.trim().length > 0, label: 'Write your title and bio', to: { name: 'profile-edit', params: { id: profile.id } } },
    { done: profile.socialLinks.length + profile.customLinks.length > 0, label: 'Add your links', to: { name: 'profile-edit', params: { id: profile.id }, query: { tab: 'links' } } },
    { done: profile.leadCapture.enabled, label: 'Turn on lead capture', to: { name: 'profile-edit', params: { id: profile.id }, query: { tab: 'lead-capture' } } },
    { done: false, label: 'Share your QR code or link', to: { name: 'share' } },
  ]
})
const remaining = computed(() => checklist.value.filter((item) => !item.done).length)

const quickActions = [
  { name: 'profiles', icon: 'pi pi-id-card', label: 'Edit profiles', text: 'Photo, links, media and branding' },
  { name: 'share', icon: 'pi pi-qrcode', label: 'Share', text: 'QR code, link and wallet pass' },
  { name: 'contact-scan', icon: 'pi pi-camera', label: 'Scan a card', text: 'Business card, badge or QR code into a contact' },
  { name: 'contacts', icon: 'pi pi-user-plus', label: 'Contacts', text: 'Everyone you’ve connected with' },
  { name: 'email-signature', icon: 'pi pi-envelope', label: 'Email signature', text: 'Branded signature in minutes' },
  { name: 'analytics', icon: 'pi pi-chart-bar', label: 'Analytics', text: 'Views, clicks and leads' },
  { name: 'team', icon: 'pi pi-briefcase', label: 'Team', text: 'Members, roles and cards' },
]
</script>

<template>
  <main class="journey-main ops-main connect-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / HOME"
      :title="`${greeting}, ${auth.firstName || 'there'}.`"
      intro="Your networking at a glance."
    >
      <template #actions>
        <Button as="router-link" :to="{ name: 'share' }" class="kedak-action" icon="pi pi-qrcode" label="Share my profile" />
        <TextLink :to="{ name: 'contact-scan' }">Scan a card</TextLink>
      </template>
    </PageHeader>

    <NoticePanel v-if="loadError" title="Your workspace couldn’t load." tone="warning" icon="pi pi-exclamation-triangle">
      {{ errorMessage(loadError) }}
    </NoticePanel>

    <div class="ops-stats connect-stats">
      <StatTile icon="pi pi-users" label="Contacts" :value="contacts.data.value?.length" :loading="contacts.isPending.value" :interactive="false" />
      <StatTile icon="pi pi-inbox" label="New leads" :value="newLeads.length" :loading="leads.isPending.value" :interactive="false" />
      <StatTile icon="pi pi-id-card" label="Profiles" :value="profiles.data.value?.length" :loading="profiles.isPending.value" :interactive="false" />
      <StatTile icon="pi pi-star" label="Favourites" :value="(contacts.data.value ?? []).filter((c) => c.favourite).length" :loading="contacts.isPending.value" :interactive="false" />
    </div>

    <div class="order-layout connect-dashboard">
      <div class="order-primary connect-stack">
        <section v-if="profiles.isPending.value || remaining > 0" class="info-card ops-panel" aria-labelledby="checklist-title">
          <div class="connect-card-head">
            <h2 id="checklist-title">Finish setting up</h2>
            <span v-if="!profiles.isPending.value" class="settings-badge is-warn">{{ remaining }} left</span>
          </div>
          <SkeletonRows v-if="profiles.isPending.value" :rows="5" label="Loading checklist">
            <div class="connect-check-row"><SkeletonText width="14rem" /></div>
          </SkeletonRows>
          <ul v-else class="connect-checklist">
            <li v-for="item in checklist" :key="item.label" :class="{ 'is-done': item.done }">
              <i :class="item.done ? 'pi pi-check-circle' : 'pi pi-circle'" aria-hidden="true"></i>
              <RouterLink v-if="!item.done" :to="item.to">{{ item.label }}</RouterLink>
              <span v-else>{{ item.label }}</span>
            </li>
          </ul>
        </section>

        <section class="info-card ops-panel" aria-labelledby="recent-leads-title">
          <div class="connect-card-head">
            <h2 id="recent-leads-title">Recent leads</h2>
            <TextLink :to="{ name: 'leads' }">All leads</TextLink>
          </div>
          <SkeletonRows v-if="leads.isPending.value" :rows="4" label="Loading leads">
            <div class="connect-mini-row">
              <PersonAvatar loading size="small" />
              <span><strong><SkeletonText width="8rem" /></strong><small><SkeletonText width="11rem" /></small></span>
            </div>
          </SkeletonRows>
          <EmptyState
            v-else-if="!recentLeads.length"
            icon="pi pi-inbox"
            title="No leads yet"
            text="When someone shares their details from your profile, they appear here."
          >
            <TextLink :to="{ name: 'share' }">Share your profile</TextLink>
          </EmptyState>
          <ul v-else class="connect-mini-list">
            <li v-for="lead in recentLeads" :key="lead.id">
              <RouterLink :to="{ name: 'lead', params: { id: lead.id } }" class="connect-mini-row">
                <PersonAvatar :name="lead.fullName" size="small" />
                <span>
                  <strong>{{ lead.fullName }}</strong>
                  <small>{{ lead.company || lead.email }}</small>
                </span>
                <span v-if="lead.status === 'new'" class="settings-badge is-warn">New</span>
                <small class="connect-mini-meta">{{ formatRelative(lead.createdAt) }}</small>
              </RouterLink>
            </li>
          </ul>
        </section>

        <section class="connect-quick-grid" aria-label="Shortcuts">
          <RouterLink v-for="action in quickActions" :key="action.name" :to="{ name: action.name }" class="info-card connect-quick">
            <span class="icon-tile icon-tile--small" aria-hidden="true"><i :class="action.icon"></i></span>
            <span>
              <strong>{{ action.label }}</strong>
              <small>{{ action.text }}</small>
            </span>
          </RouterLink>
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel connect-profile-card" aria-labelledby="my-profile-title">
          <h2 id="my-profile-title">Your profile</h2>
          <div class="connect-mini-row">
            <PersonAvatar :name="primary?.fullName" :photo-url="primary?.photoUrl" :loading="profiles.isPending.value" size="large" />
            <span>
              <strong><SkeletonText v-if="!primary" width="8rem" /><template v-else>{{ primary.fullName }}</template></strong>
              <small><SkeletonText v-if="!primary" width="10rem" /><template v-else>{{ [primary.jobTitle, primary.company].filter(Boolean).join(' · ') || 'Add your title' }}</template></small>
            </span>
          </div>
          <p class="connect-profile-url">
            <SkeletonText v-if="!primary" width="12rem" />
            <template v-else>{{ profileUrl(primary.slug) }}</template>
          </p>
          <div v-if="primary" class="connect-inline-actions">
            <CopyButton :text="profileUrl(primary.slug)" label="Copy link" compact />
            <RouterLink :to="{ name: 'profile-edit', params: { id: primary.id } }" class="text-link text-link--forward">
              <span class="text-link-label">Edit profile</span>
              <svg class="text-link-arrow" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
            </RouterLink>
          </div>
        </section>
      </aside>
    </div>
  </main>
</template>
