<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage, NotFoundError } from '../../../services/errors'
import { formatDate, formatNumber } from '../../../utils/format'
import CardRow from '../components/cards/CardRow.vue'
import ReasonDialog from '../components/cards/ReasonDialog.vue'
import PlanBadge from '../components/PlanBadge.vue'
import StatusBadge from '../components/StatusBadge.vue'
import TeamMemberRow from '../components/teams/TeamMemberRow.vue'
import TeamSeatsDialog from '../components/teams/TeamSeatsDialog.vue'
import TeamTransferDialog from '../components/teams/TeamTransferDialog.vue'
import {
  useChangeTeamSeats,
  useOpsTeam,
  useReactivateTeam,
  useSuspendTeam,
  useTransferTeamOwner,
} from '../queries/teams'

/**
 * One team (/ops/teams/:id): info, owner, seats, members, cards and subscription. Admins change
 * seats, transfer ownership and suspend / reactivate; ops read only.
 */
const route = useRoute()
const toast = useToast()
const id = computed(() => String(route.params.id))
const query = useOpsTeam(id)
const team = computed(() => query.data.value ?? null)
const loading = computed(() => query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.error.value && !notFound.value
    ? errorMessage(query.error.value, 'The team couldn’t load.')
    : '',
)
const can = computed(() => team.value?.permissions)
const isAdminView = computed(
  () =>
    can.value &&
    (can.value.changeSeats || can.value.transferOwner || can.value.suspend || can.value.reactivate),
)

function done(summary: string) {
  toast.add({ severity: 'success', summary, life: 2400 })
}

const seatsOpen = ref(false)
const seats = useChangeTeamSeats()
async function saveSeats(input: { seats: number; reason: string }) {
  try {
    await seats.mutateAsync({ id: id.value, ...input })
    seatsOpen.value = false
    done('Seats updated')
  } catch {
    // shown in the dialog
  }
}

const transferOpen = ref(false)
const transfer = useTransferTeamOwner()
async function saveTransfer(input: { accountId: string; reason: string }) {
  try {
    await transfer.mutateAsync({ id: id.value, ...input })
    transferOpen.value = false
    done('Ownership transferred')
  } catch {
    // shown in the dialog
  }
}

const suspendOpen = ref(false)
const suspend = useSuspendTeam()
async function saveSuspend(reason: string) {
  try {
    await suspend.mutateAsync({ id: id.value, reason })
    suspendOpen.value = false
    done('Team suspended')
  } catch {
    // shown in the dialog
  }
}

const reactivateOpen = ref(false)
const reactivate = useReactivateTeam()
async function saveReactivate(reason: string) {
  try {
    await reactivate.mutateAsync({ id: id.value, reason })
    reactivateOpen.value = false
    done('Team reactivated')
  } catch {
    // shown in the dialog
  }
}

const DIALOGS = {
  seats: { mutation: seats, open: seatsOpen },
  transfer: { mutation: transfer, open: transferOpen },
  suspend: { mutation: suspend, open: suspendOpen },
  reactivate: { mutation: reactivate, open: reactivateOpen },
}
/** Opens a dialog with the previous attempt's error cleared. */
function open(dialog: keyof typeof DIALOGS) {
  DIALOGS[dialog].mutation.reset()
  DIALOGS[dialog].open.value = true
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-team-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / TEAMS"
      :title="team ? `${team.name}.` : loading ? 'Team.' : 'Team not found.'"
      intro="Members, seats, cards and billing for this team."
    >
      <template #below>
        <TextLink :to="{ name: 'ops-teams' }" direction="back">All teams</TextLink>
      </template>
    </PageHeader>

    <NoticePanel v-if="notFound" tone="warning" title="That team no longer exists">
      <p>It may have been deleted by its owner.</p>
    </NoticePanel>
    <NoticePanel v-else-if="loadError" tone="warning" title="The team couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <div v-else class="order-layout ops-team-layout">
      <div class="order-primary">
        <NoticePanel
          v-if="team?.status === 'suspended'"
          tone="warning"
          icon="pi pi-ban"
          title="This team is suspended"
        >
          <p>
            Members are on the Free plan since {{ formatDate(team.suspendedAt) }}.
            <template v-if="team.suspendedReason">Reason: “{{ team.suspendedReason }}”.</template>
          </p>
        </NoticePanel>

        <section class="info-card ops-panel" aria-labelledby="ops-team-info">
          <div class="ops-panel-head">
            <h2 id="ops-team-info">Team</h2>
            <PlanBadge plan="team" :loading="loading" />
          </div>
          <dl class="ops-facts">
            <div>
              <dt>Owner</dt>
              <dd>
                <SkeletonText v-if="loading" width="10rem" />
                <template v-else-if="team">
                  <RouterLink :to="{ name: 'ops-account', params: { id: team.owner.id } }">{{
                    team.owner.name
                  }}</RouterLink>
                  <small class="ops-card-sub">{{ team.owner.email }}</small>
                </template>
              </dd>
            </div>
            <div>
              <dt>Seats</dt>
              <dd>
                <SkeletonText v-if="loading" width="5rem" />
                <template v-else-if="team"
                  >{{ team.seatsUsed }} of {{ team.seats }} used<template
                    v-if="team.seatsUsed >= team.seats"
                  >
                    · <span class="settings-badge is-warn">Full</span></template
                  ></template
                >
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <SkeletonText v-if="loading" width="4rem" />
                <template v-else>{{
                  team?.status === 'suspended' ? 'Suspended' : 'Active'
                }}</template>
              </dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>
                <SkeletonText v-if="loading" width="6rem" />
                <template v-else>{{ formatDate(team?.createdAt) }}</template>
              </dd>
            </div>
            <div>
              <dt>Subscription</dt>
              <dd>
                <SkeletonText v-if="loading" width="9rem" />
                <template v-else-if="team?.subscription">
                  <StatusBadge kind="subscription" :status="team.subscription.status" />
                  {{ team.subscription.quantity }} seats,
                  {{ team.subscription.interval === 'year' ? 'yearly' : 'monthly' }} ·
                  <RouterLink :to="{ name: 'ops-subscriptions', query: { q: team.owner.email } }"
                    >View</RouterLink
                  >
                </template>
                <template v-else>None</template>
              </dd>
            </div>
          </dl>
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-team-members">
          <div class="ops-panel-head">
            <h2 id="ops-team-members">Members</h2>
            <small class="ops-panel-meta">
              <SkeletonText v-if="loading" width="5rem" />
              <template v-else-if="team">{{ team.members.length }} members</template>
            </small>
          </div>
          <ul class="ops-rows">
            <SkeletonRows v-if="loading" :rows="3" label="Loading members">
              <TeamMemberRow loading />
            </SkeletonRows>
            <template v-else>
              <TeamMemberRow
                v-for="member in team?.members ?? []"
                :key="member.id"
                :member="member"
              />
            </template>
          </ul>
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-team-cards">
          <div class="ops-panel-head">
            <h2 id="ops-team-cards">Cards</h2>
            <small class="ops-panel-meta">
              <SkeletonText v-if="loading" width="4rem" />
              <template v-else-if="team"
                >{{ formatNumber(team.cardCount) }} card{{
                  team.cardCount === 1 ? '' : 's'
                }}</template
              >
            </small>
          </div>
          <ul class="ops-rows">
            <SkeletonRows v-if="loading" :rows="2" label="Loading cards">
              <CardRow loading />
            </SkeletonRows>
            <template v-else>
              <CardRow v-for="card in team?.cards ?? []" :key="card.id" :card="card" />
            </template>
          </ul>
          <EmptyState
            v-if="!loading && !team?.cards.length"
            icon="pi pi-credit-card"
            title="No team cards"
            text="Cards registered by the team’s card managers show here."
          />
          <TextLink
            v-if="team && team.cardCount > team.cards.length"
            :to="{ name: 'ops-cards', query: { team: team.id } }"
            >All {{ team.cardCount }} cards</TextLink
          >
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="ops-team-actions">
          <div class="ops-panel-head">
            <h2 id="ops-team-actions">Admin actions</h2>
          </div>
          <div v-if="loading" class="ops-card-action-list" aria-hidden="true">
            <span class="ops-card-action-skeleton"><SkeletonText width="9rem" /></span>
          </div>
          <template v-else-if="team && can">
            <div v-if="isAdminView" class="ops-card-action-list">
              <ActionButton
                v-if="can.changeSeats"
                kind="edit"
                icon="pi pi-sliders-h"
                label="Change seats"
                full
                @click="open('seats')"
              />
              <ActionButton
                v-if="can.transferOwner"
                kind="edit"
                icon="pi pi-arrow-right-arrow-left"
                label="Transfer ownership"
                full
                @click="open('transfer')"
              />
              <ActionButton
                v-if="can.suspend"
                kind="delete"
                icon="pi pi-ban"
                label="Suspend team"
                full
                @click="open('suspend')"
              />
              <ActionButton
                v-if="can.reactivate"
                kind="save"
                type="button"
                icon="pi pi-replay"
                label="Reactivate team"
                full
                @click="open('reactivate')"
              />
            </div>
            <p v-else class="settings-note">
              Read only. Admins change seats, ownership and suspension.
            </p>
          </template>
        </section>
      </aside>
    </div>

    <template v-if="team">
      <TeamSeatsDialog
        v-model:visible="seatsOpen"
        :team="team"
        :loading="seats.isPending.value"
        :error="seats.error.value"
        @confirm="saveSeats"
      />
      <TeamTransferDialog
        v-model:visible="transferOpen"
        :team="team"
        :loading="transfer.isPending.value"
        :error="transfer.error.value"
        @confirm="saveTransfer"
      />
      <ReasonDialog
        v-model:visible="suspendOpen"
        :title="`Suspend ${team.name}?`"
        action-label="Suspend team"
        action-icon="pi pi-ban"
        danger
        :loading="suspend.isPending.value"
        :error="suspend.error.value"
        @confirm="saveSuspend"
      >
        All {{ team.members.length }} members lose the Team plan and fall back to Free. The
        subscription is not canceled (do that on Subscriptions).
      </ReasonDialog>
      <ReasonDialog
        v-model:visible="reactivateOpen"
        :title="`Reactivate ${team.name}?`"
        action-label="Reactivate team"
        action-icon="pi pi-replay"
        :required="false"
        :loading="reactivate.isPending.value"
        :error="reactivate.error.value"
        @confirm="saveReactivate"
      >
        Members get the Team plan back.
      </ReasonDialog>
    </template>
  </main>
</template>
