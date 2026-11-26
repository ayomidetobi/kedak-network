<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Skeleton from 'primevue/skeleton'
import NoticePanel from '../../../components/NoticePanel.vue'
import StatTile from '../../../components/StatTile.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage, NotFoundError } from '../../../services/errors'
import { formatDate, formatRelative, initialsOf } from '../../../utils/format'
import AuditEntryRow from '../components/AuditEntryRow.vue'
import PlanBadge from '../components/PlanBadge.vue'
import StatusBadge from '../components/StatusBadge.vue'
import AccountActionsPanel from '../components/accounts/AccountActionsPanel.vue'
import AccountAttributionPanel from '../components/accounts/AccountAttributionPanel.vue'
import AccountCardsPanel from '../components/accounts/AccountCardsPanel.vue'
import AccountFeaturesPanel from '../components/accounts/AccountFeaturesPanel.vue'
import AccountPlanPanel from '../components/accounts/AccountPlanPanel.vue'
import AccountProfilesPanel from '../components/accounts/AccountProfilesPanel.vue'
import AccountTeamPanel from '../components/accounts/AccountTeamPanel.vue'
import { useAccount, useAccountAudit } from '../queries/accounts'

/**
 * One account (/ops/accounts/:id): profiles with moderation, plan and subscription (admins give
 * or end comps), feature overrides (admins), NFC cards, team, account actions and the latest
 * audit entries. The page frame and panel headings render at once; panels take `loading`.
 * What each role may do comes from the record's `permissions` (the API enforces it).
 */
const route = useRoute()
const accountId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null))
const query = useAccount(accountId)
const activity = useAccountAudit(accountId, 8)

const account = computed(() => query.data.value ?? null)
const loading = computed(() => query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.error.value ? errorMessage(query.error.value, 'This account couldn’t load.') : '',
)

const tiles = computed(() => {
  const a = account.value
  return [
    {
      key: 'profiles',
      icon: 'pi pi-id-card',
      label: 'Profiles',
      value: a ? String(a.profileCount) : '',
      detail: a ? `${a.profiles.filter((p) => p.published).length} published` : '',
    },
    {
      key: 'cards',
      icon: 'pi pi-credit-card',
      label: 'NFC cards',
      value: a ? String(a.cardCount) : '',
      detail: a ? `${a.cards.filter((c) => c.status === 'active').length} active` : '',
    },
    {
      key: 'signin',
      icon: a?.provider === 'google' ? 'pi pi-google' : 'pi pi-key',
      label: 'Sign-in',
      value: a ? (a.provider === 'google' ? 'Google' : 'Password') : '',
      detail: a ? (a.emailVerified ? 'Email verified' : 'Email not verified') : '',
      width: '5rem',
    },
    {
      key: 'active',
      icon: 'pi pi-clock',
      label: 'Last active',
      value: a ? (a.lastActiveAt ? formatRelative(a.lastActiveAt) : 'Never') : '',
      detail: a ? `Signed up ${formatDate(a.createdAt)}` : '',
      width: '5rem',
    },
  ]
})
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-account">
    <RouterLink :to="{ name: 'ops-accounts' }" class="text-link ops-back">
      <i class="pi pi-arrow-left" aria-hidden="true"></i> Accounts
    </RouterLink>

    <NoticePanel
      v-if="loadError"
      :tone="notFound ? 'info' : 'warning'"
      :title="notFound ? 'This account no longer exists' : 'This account couldn’t load'"
      :level="1"
    >
      <p>
        {{ notFound ? 'It may have been deleted. The audit log keeps its history.' : loadError }}
      </p>
      <template #actions>
        <TextLink :to="{ name: 'ops-accounts' }">Back to accounts</TextLink>
      </template>
    </NoticePanel>

    <template v-else>
      <header
        class="order-header connect-page-header ops-account-header"
        :aria-busy="loading || undefined"
      >
        <div class="person-title">
          <Skeleton
            v-if="loading || !account"
            shape="circle"
            size="64px"
            class="ops-account-avatar"
          />
          <span v-else class="people-avatar is-large ops-account-avatar" aria-hidden="true">{{
            initialsOf(account.name || account.email)
          }}</span>
          <div class="ops-account-title">
            <p class="eyebrow">KEDAK CONNECT / OPS / ACCOUNTS</p>
            <h1 class="page-title">
              <SkeletonText v-if="loading || !account" width="14rem" />
              <template v-else>{{ account.name || account.email }}.</template>
            </h1>
            <p class="intro-copy ops-account-email">
              <SkeletonText v-if="loading || !account" width="15rem" />
              <template v-else>{{ account.email }}</template>
            </p>
            <p class="person-badges">
              <template v-if="loading || !account">
                <PlanBadge loading />
                <StatusBadge kind="account" loading />
              </template>
              <template v-else>
                <PlanBadge :plan="account.plan" />
                <StatusBadge kind="account" :status="account.status" />
                <span v-if="account.team" class="ops-badge is-neutral">
                  <i class="pi pi-sitemap" aria-hidden="true"></i>{{ account.team.name }}
                </span>
              </template>
            </p>
          </div>
        </div>
      </header>

      <NoticePanel
        v-if="account?.status === 'suspended'"
        tone="warning"
        icon="pi pi-ban"
        title="This account is suspended"
      >
        <p>
          Kedak Connect is blocked (workspace and public pages): their profiles and NFC card taps
          show “unavailable”. Their Kedak shop account is not affected.
          <template v-if="account.suspendedReason">
            Reason: “{{ account.suspendedReason }}”.</template
          >
        </p>
      </NoticePanel>

      <div class="ops-stats person-summary ops-account-summary">
        <StatTile
          v-for="tile in tiles"
          :key="tile.key"
          :icon="tile.icon"
          :label="tile.label"
          :value="tile.value"
          :detail="tile.detail"
          :value-width="tile.width ?? '2.2ch'"
          has-detail
          :interactive="false"
          :loading="loading"
        />
      </div>

      <div class="order-layout ops-account-layout">
        <div class="order-primary">
          <AccountProfilesPanel :account="account" :loading="loading" />
          <AccountPlanPanel :account="account" :loading="loading" />
          <AccountFeaturesPanel v-if="account?.permissions.canOverride" :account="account" />

          <section class="info-card ops-panel" aria-labelledby="ops-account-activity">
            <div class="ops-panel-head">
              <h2 id="ops-account-activity">Recent activity</h2>
              <TextLink v-if="accountId" :to="{ name: 'ops-audit', query: { target: accountId } }"
                >See all</TextLink
              >
            </div>
            <ul class="ops-rows">
              <SkeletonRows v-if="activity.isPending.value" :rows="4" label="Loading activity">
                <AuditEntryRow loading />
              </SkeletonRows>
              <template v-else>
                <AuditEntryRow
                  v-for="entry in activity.data.value?.data ?? []"
                  :key="entry.id"
                  :entry="entry"
                />
              </template>
            </ul>
            <p
              v-if="!activity.isPending.value && !activity.data.value?.data.length"
              class="settings-note"
            >
              No staff changes recorded for this account yet.
            </p>
          </section>
        </div>

        <aside class="order-secondary">
          <AccountActionsPanel :account="account" :loading="loading" />
          <AccountCardsPanel :account="account" :loading="loading" />
          <AccountTeamPanel :account="account" :loading="loading" />
          <AccountAttributionPanel :account="account" :loading="loading" />
          <section class="info-card ops-panel" aria-labelledby="ops-account-ids">
            <h2 id="ops-account-ids">Details</h2>
            <dl class="ops-facts settings-facts">
              <div>
                <dt>Account ID</dt>
                <dd class="person-id">
                  <SkeletonText v-if="loading" width="8rem" />
                  <template v-else>{{ account?.id }}</template>
                </dd>
              </div>
              <div>
                <dt>Signed up</dt>
                <dd>
                  <SkeletonText v-if="loading" width="6rem" />
                  <template v-else>{{ formatDate(account?.createdAt) }}</template>
                </dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>
                  <SkeletonText v-if="loading" width="6rem" />
                  <template v-else>{{
                    account?.emailVerified ? 'Verified' : 'Not verified'
                  }}</template>
                </dd>
              </div>
              <div>
                <dt>Print card downloads</dt>
                <dd>
                  <SkeletonText v-if="loading" width="5rem" />
                  <template v-else
                    >{{ account?.printCardDownloadsThisMonth ?? 0 }} this month</template
                  >
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
