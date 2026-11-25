<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Button from 'primevue/button'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import StatTile from '../../../components/StatTile.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useTeamActivity, useTeamMembers } from '../../../queries/team'
import { errorMessage } from '../../../services/errors'
import { formatNumber } from '../../../utils/format'
import ActivityFeed from '../components/ActivityFeed.vue'
import CreateTeamPanel from '../components/CreateTeamPanel.vue'
import TeamIdentity from '../components/TeamIdentity.vue'
import TeamSettingsCard from '../components/TeamSettingsCard.vue'
import { useTeamAccess } from '../useTeamAccess'

/** Team admin dashboard, or the "Create your team" state for accounts without one. */
const router = useRouter()
const { team, hasTeam, can, isPending: contextPending, error: contextError } = useTeamAccess()
const members = useTeamMembers({})
const activity = useTeamActivity()

const list = computed(() => members.data.value ?? [])
const loading = computed(() => contextPending.value || members.isPending.value)
const count = (status: string) => list.value.filter((member) => member.status === status).length
const sum = (key: 'views' | 'exchanges' | 'leads') =>
  list.value.reduce((total, member) => total + member.stats[key], 0)

const topPerformers = computed(() =>
  list.value
    .filter(
      (member) => member.status === 'active' && member.stats.leads + member.stats.exchanges > 0,
    )
    .sort((a, b) => b.stats.leads - a.stats.leads || b.stats.exchanges - a.stats.exchanges)
    .slice(0, 4),
)
const loadError = computed(() => contextError.value ?? members.error.value ?? activity.error.value)

const quickLinks = [
  {
    name: 'team-members',
    icon: 'pi pi-user-plus',
    label: 'Members',
    text: 'Invite, suspend and remove people',
  },
  {
    name: 'team-roles',
    icon: 'pi pi-shield',
    label: 'Roles & permissions',
    text: 'Who can do what',
  },
  {
    name: 'team-contacts',
    icon: 'pi pi-address-book',
    label: 'Team contacts',
    text: 'Every contact the team collected',
  },
  {
    name: 'team-analytics',
    icon: 'pi pi-chart-line',
    label: 'Team analytics',
    text: 'Compare members and periods',
  },
  {
    name: 'team-cards',
    icon: 'pi pi-th-large',
    label: 'Team cards',
    text: 'Assign and track smart cards',
  },
]

function openMembers(status?: string) {
  void router.push({ name: 'team-members', query: status ? { status } : {} })
}
</script>

<template>
  <main class="journey-main ops-main connect-page team-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / TEAM"
      :title="hasTeam || contextPending ? 'Team overview.' : 'Your team.'"
      :intro="
        hasTeam || contextPending
          ? 'How your team is networking, and everything you need to run it.'
          : 'Kedak Connect for teams: shared contacts, roles and smart cards for everyone.'
      "
    >
      <template v-if="hasTeam || contextPending" #below>
        <TeamIdentity :team="team" :seats-used="list.length" :loading="loading" />
      </template>
      <template v-if="hasTeam && can('members.invite')" #actions>
        <Button
          as="router-link"
          :to="{ name: 'team-members', query: { invite: '1' } }"
          class="kedak-action"
          icon="pi pi-user-plus"
          label="Invite member"
        />
      </template>
    </PageHeader>

    <NoticePanel
      v-if="loadError"
      title="Your team couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(loadError) }}
    </NoticePanel>

    <CreateTeamPanel v-else-if="!contextPending && !hasTeam" />

    <template v-else>
      <div class="ops-stats connect-stats team-stats">
        <StatTile
          icon="pi pi-users"
          label="Members"
          :value="list.length"
          :loading="loading"
          @select="openMembers()"
        />
        <StatTile
          icon="pi pi-check-circle"
          label="Active"
          :value="count('active')"
          :loading="loading"
          @select="openMembers('active')"
        />
        <StatTile
          icon="pi pi-envelope"
          label="Pending invites"
          :value="count('invited')"
          :loading="loading"
          @select="openMembers('invited')"
        />
        <StatTile
          icon="pi pi-eye"
          label="Profile views"
          :value="formatNumber(sum('views'))"
          :loading="loading"
          value-width="3ch"
          :interactive="false"
        />
        <StatTile
          icon="pi pi-arrow-right-arrow-left"
          label="Exchanges"
          :value="formatNumber(sum('exchanges'))"
          :loading="loading"
          :interactive="false"
        />
        <StatTile
          icon="pi pi-inbox"
          label="Leads"
          :value="formatNumber(sum('leads'))"
          :loading="loading"
          :interactive="false"
        />
      </div>

      <div class="order-layout">
        <div class="order-primary connect-stack">
          <section class="info-card ops-panel" aria-labelledby="team-activity-title">
            <div class="connect-card-head">
              <h2 id="team-activity-title">Recent activity</h2>
            </div>
            <ActivityFeed
              :items="activity.data.value"
              :members="list"
              :loading="activity.isPending.value || loading"
              :limit="6"
            />
          </section>

          <section class="info-card ops-panel" aria-labelledby="team-top-title">
            <div class="connect-card-head">
              <h2 id="team-top-title">Top performers</h2>
              <TextLink v-if="can('analytics.view-team')" :to="{ name: 'team-analytics' }"
                >Team analytics</TextLink
              >
            </div>
            <ol v-if="loading" class="connect-mini-list team-top-list">
              <SkeletonRows :rows="4" label="Loading top performers">
                <li>
                  <span class="connect-mini-row">
                    <span class="team-rank" aria-hidden="true">·</span>
                    <PersonAvatar loading size="small" />
                    <span
                      ><strong><SkeletonText width="8rem" /></strong
                      ><small><SkeletonText width="6rem" /></small
                    ></span>
                    <small class="connect-mini-meta"><SkeletonText width="5rem" /></small>
                  </span>
                </li>
              </SkeletonRows>
            </ol>
            <EmptyState
              v-else-if="!topPerformers.length"
              icon="pi pi-chart-line"
              title="No results yet"
              text="Once members share their profiles, the people bringing in the most leads appear here."
            />
            <ol v-else class="connect-mini-list team-top-list">
              <li v-for="(member, index) in topPerformers" :key="member.id">
                <RouterLink
                  :to="{ name: 'team-member', params: { id: member.id } }"
                  class="connect-mini-row"
                >
                  <span class="team-rank" :aria-label="`Rank ${index + 1}`">{{ index + 1 }}</span>
                  <PersonAvatar :name="member.fullName" :photo-url="member.photoUrl" size="small" />
                  <span>
                    <strong>{{ member.fullName }}</strong>
                    <small>{{ member.jobTitle || member.email }}</small>
                  </span>
                  <small class="connect-mini-meta">
                    {{ formatNumber(member.stats.leads) }} leads ·
                    {{ formatNumber(member.stats.exchanges) }} exchanges
                  </small>
                </RouterLink>
              </li>
            </ol>
          </section>

          <section class="connect-quick-grid" aria-label="Team shortcuts">
            <RouterLink
              v-for="link in quickLinks"
              :key="link.name"
              :to="{ name: link.name }"
              class="info-card connect-quick"
            >
              <span class="icon-tile icon-tile--small" aria-hidden="true"
                ><i :class="link.icon"></i
              ></span>
              <span>
                <strong>{{ link.label }}</strong>
                <small>{{ link.text }}</small>
              </span>
            </RouterLink>
          </section>
        </div>

        <aside class="order-secondary">
          <TeamSettingsCard
            :team="team"
            :seats-used="list.length"
            :can-manage="can('team.manage')"
            :loading="loading"
          />
        </aside>
      </div>
    </template>
  </main>
</template>
