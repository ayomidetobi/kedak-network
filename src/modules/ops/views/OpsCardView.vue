<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import CopyButton from '../../../components/CopyButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage, NotFoundError } from '../../../services/errors'
import {
  confirmAction,
  formatDate,
  formatDateTime,
  formatNumber,
  formatRelative,
  profileUrl,
} from '../../../utils/format'
import CardHistory from '../components/cards/CardHistory.vue'
import CardReassignDialog from '../components/cards/CardReassignDialog.vue'
import ReasonDialog from '../components/cards/ReasonDialog.vue'
import ConfirmTyped from '../components/ConfirmTyped.vue'
import StatusBadge from '../components/StatusBadge.vue'
import {
  useChangeCardStatus,
  useDeleteCard,
  useOpsCard,
  useReassignCard,
  useReleaseCard,
} from '../queries/cards'
import type { CardStatusAction } from '../types'

/**
 * One NFC card (/ops/cards/:id): facts, owner and profile, taps, the fixed card URL, status
 * history, and the actions the role may take (permissions from the API): status changes,
 * release, reassign, delete.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = computed(() => String(route.params.id))
const query = useOpsCard(id)
const card = computed(() => query.data.value ?? null)
const loading = computed(() => query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.error.value && !notFound.value
    ? errorMessage(query.error.value, 'The card couldn’t load.')
    : '',
)
const can = computed(() => card.value?.permissions)

function done(summary: string) {
  toast.add({ severity: 'success', summary, life: 2400 })
}

const statusChange = useChangeCardStatus()
const pendingAction = ref<CardStatusAction | null>(null)
const statusError = ref('')
const CONFIRM: Record<CardStatusAction, (serial: string) => string> = {
  lose: (s) => `Mark ${s} as lost? Tapping it will show “card reported lost”.`,
  deactivate: (s) => `Deactivate ${s}? Taps stop opening any profile until it is reactivated.`,
  reactivate: (s) => `Reactivate ${s}? It starts working again.`,
}
const DONE: Record<CardStatusAction, string> = {
  lose: 'Card marked lost',
  deactivate: 'Card deactivated',
  reactivate: 'Card reactivated',
}
async function runStatus(action: CardStatusAction) {
  if (!card.value || !confirmAction(CONFIRM[action](card.value.serial))) return
  statusError.value = ''
  pendingAction.value = action
  try {
    await statusChange.mutateAsync({ id: card.value.id, action })
    done(DONE[action])
  } catch (problem) {
    statusError.value = errorMessage(problem)
  } finally {
    pendingAction.value = null
  }
}

const releasing = ref(false)
const release = useReleaseCard()
async function confirmRelease(reason: string) {
  if (!card.value) return
  try {
    await release.mutateAsync({ id: card.value.id, reason })
    releasing.value = false
    done('Card released to stock')
  } catch {
    // shown in the dialog
  }
}

const reassigning = ref(false)
const reassign = useReassignCard()
async function confirmReassign(input: { accountId: string; reason: string }) {
  if (!card.value) return
  try {
    await reassign.mutateAsync({ id: card.value.id, ...input })
    reassigning.value = false
    done('Card reassigned')
  } catch {
    // shown in the dialog
  }
}

const deleting = ref(false)
const remove = useDeleteCard()
async function confirmDelete() {
  if (!card.value) return
  try {
    await remove.mutateAsync(card.value.id)
    deleting.value = false
    done('Card deleted')
    void router.replace({ name: 'ops-cards' })
  } catch {
    // shown in the dialog
  }
}

const hasStatusActions = computed(
  () => can.value && (can.value.markLost || can.value.deactivate || can.value.reactivate),
)
const hasOwnerActions = computed(() => can.value && (can.value.release || can.value.reassign))
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-card-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / NFC CARDS"
      :title="card ? `${card.serial}.` : loading ? 'NFC card.' : 'Card not found.'"
      intro="The card’s owner, profile, taps and status history."
    >
      <template #below>
        <TextLink :to="{ name: 'ops-cards' }" direction="back">All cards</TextLink>
      </template>
    </PageHeader>

    <NoticePanel v-if="notFound" tone="warning" title="That card isn’t in the inventory">
      <p>It may have been deleted. Search the inventory by serial instead.</p>
    </NoticePanel>
    <NoticePanel v-else-if="loadError" tone="warning" title="The card couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <div v-else class="order-layout ops-card-layout">
      <div class="order-primary">
        <section class="info-card ops-panel" aria-labelledby="ops-card-facts">
          <div class="ops-panel-head">
            <h2 id="ops-card-facts">Card</h2>
            <StatusBadge kind="card" :status="card?.status" :loading="loading" />
          </div>
          <dl class="ops-facts">
            <div>
              <dt>Serial</dt>
              <dd class="ops-serial">
                <SkeletonText v-if="loading" width="8rem" />
                <template v-else>{{ card?.serial }}</template>
              </dd>
            </div>
            <div>
              <dt>Batch</dt>
              <dd>
                <SkeletonText v-if="loading" width="6rem" />
                <RouterLink
                  v-else-if="card"
                  :to="{ name: 'ops-cards', query: { batch: card.batch } }"
                  >{{ card.batch }}</RouterLink
                >
              </dd>
            </div>
            <div>
              <dt>Finish</dt>
              <dd>
                <SkeletonText v-if="loading" width="4rem" />
                <template v-else>{{ card?.finish }}</template>
              </dd>
            </div>
            <div>
              <dt>Added</dt>
              <dd>
                <SkeletonText v-if="loading" width="6rem" />
                <template v-else>{{ formatDate(card?.createdAt) }}</template>
              </dd>
            </div>
            <div>
              <dt>Claimed</dt>
              <dd>
                <SkeletonText v-if="loading" width="6rem" />
                <template v-else-if="card?.claimedAt">{{ formatDate(card.claimedAt) }}</template>
                <template v-else-if="card?.releasedAt"
                  >Released {{ formatDate(card.releasedAt) }}</template
                >
                <template v-else>Never</template>
              </dd>
            </div>
            <div v-if="loading || card?.notes">
              <dt>Notes</dt>
              <dd>
                <SkeletonText v-if="loading" width="10rem" />
                <template v-else>{{ card?.notes }}</template>
              </dd>
            </div>
          </dl>
          <div class="ops-card-url">
            <span>
              <small>Card URL (programmed on the chip)</small>
              <code>
                <SkeletonText v-if="loading" width="14rem" />
                <template v-else>{{ card?.url }}</template>
              </code>
            </span>
            <CopyButton v-if="card" :text="card.url" label="Copy URL" compact />
          </div>
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-card-owner">
          <div class="ops-panel-head">
            <h2 id="ops-card-owner">Owner and profile</h2>
          </div>
          <dl class="ops-facts">
            <div>
              <dt>Owner</dt>
              <dd>
                <SkeletonText v-if="loading" width="11rem" />
                <template v-else-if="card?.owner">
                  <RouterLink
                    v-if="can?.viewOwner"
                    :to="{ name: 'ops-account', params: { id: card.owner.id } }"
                    >{{ card.owner.name }}</RouterLink
                  >
                  <template v-else>{{ card.owner.name }}</template>
                  <small class="ops-card-sub">{{ card.owner.email }}</small>
                </template>
                <template v-else>None (in stock)</template>
              </dd>
            </div>
            <div>
              <dt>Profile</dt>
              <dd>
                <SkeletonText v-if="loading" width="8rem" />
                <a
                  v-else-if="card?.profile"
                  :href="profileUrl(card.profile.slug)"
                  target="_blank"
                  rel="noopener"
                  >{{ card.profile.name }} <small>/@{{ card.profile.slug }}</small></a
                >
                <template v-else>None chosen</template>
              </dd>
            </div>
            <div>
              <dt>Team</dt>
              <dd>
                <SkeletonText v-if="loading" width="7rem" />
                <template v-else-if="card?.team">
                  <RouterLink
                    v-if="can?.viewOwner"
                    :to="{ name: 'ops-team', params: { id: card.team.id } }"
                    >{{ card.team.name }}</RouterLink
                  >
                  <template v-else>{{ card.team.name }}</template>
                </template>
                <template v-else>—</template>
              </dd>
            </div>
            <div>
              <dt>Taps</dt>
              <dd>
                <SkeletonText v-if="loading" width="3ch" />
                <template v-else-if="card">{{ formatNumber(card.taps) }}</template>
              </dd>
            </div>
            <div>
              <dt>Last tap</dt>
              <dd>
                <SkeletonText v-if="loading" width="6rem" />
                <time
                  v-else-if="card?.lastTapAt"
                  :datetime="card.lastTapAt"
                  :title="formatDateTime(card.lastTapAt)"
                  >{{ formatRelative(card.lastTapAt) }}</time
                >
                <template v-else>Never</template>
              </dd>
            </div>
          </dl>
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-card-history">
          <div class="ops-panel-head">
            <h2 id="ops-card-history">Status history</h2>
          </div>
          <CardHistory :card="card" :loading="loading" />
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel ops-card-actions" aria-labelledby="ops-card-actions">
          <div class="ops-panel-head">
            <h2 id="ops-card-actions">Actions</h2>
          </div>
          <div v-if="loading" class="ops-card-action-list" aria-hidden="true">
            <span class="ops-card-action-skeleton"><SkeletonText width="9rem" /></span>
            <span class="ops-card-action-skeleton"><SkeletonText width="9rem" /></span>
          </div>
          <template v-else-if="card && can">
            <div v-if="hasStatusActions" class="ops-card-action-list">
              <ActionButton
                v-if="can.markLost"
                kind="edit"
                icon="pi pi-exclamation-triangle"
                label="Mark lost"
                full
                :loading="pendingAction === 'lose'"
                @click="runStatus('lose')"
              />
              <ActionButton
                v-if="can.deactivate"
                kind="delete"
                icon="pi pi-power-off"
                label="Deactivate"
                full
                :loading="pendingAction === 'deactivate'"
                @click="runStatus('deactivate')"
              />
              <ActionButton
                v-if="can.reactivate"
                kind="save"
                type="button"
                icon="pi pi-replay"
                label="Reactivate"
                full
                :loading="pendingAction === 'reactivate'"
                @click="runStatus('reactivate')"
              />
            </div>
            <p v-if="statusError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ statusError }}</span>
            </p>
            <div v-if="hasOwnerActions" class="ops-card-action-list">
              <ActionButton
                v-if="can.reassign"
                kind="edit"
                icon="pi pi-arrow-right-arrow-left"
                label="Reassign to account"
                full
                @click="(reassign.reset(), (reassigning = true))"
              />
              <ActionButton
                v-if="can.release"
                kind="delete"
                icon="pi pi-sign-out"
                label="Release from owner"
                full
                @click="(release.reset(), (releasing = true))"
              />
            </div>
            <div v-if="can.delete" class="ops-card-action-list">
              <ActionButton
                kind="delete"
                label="Delete card"
                full
                class="person-danger-soft"
                @click="(remove.reset(), (deleting = true))"
              />
            </div>
            <p v-if="!can.viewOwner && card.owner" class="settings-note">
              This card belongs to a customer. Ops handle owner and status changes.
            </p>
            <p v-else-if="!can.viewOwner" class="settings-note">
              Production can mark stock lost, deactivate or reactivate it. Owner changes are made by
              Ops.
            </p>
            <p
              v-else-if="!hasStatusActions && !hasOwnerActions && !can.delete"
              class="settings-note"
            >
              No actions available for this card.
            </p>
          </template>
        </section>
      </aside>
    </div>

    <template v-if="card">
      <ReasonDialog
        v-model:visible="releasing"
        :title="`Release ${card.serial}?`"
        action-label="Release card"
        action-icon="pi pi-sign-out"
        danger
        :loading="release.isPending.value"
        :error="release.error.value"
        @confirm="confirmRelease"
      >
        {{ card.owner?.email }} loses the card. Its profile link and taps are cleared and it goes
        back to stock<template v-if="card.status === 'lost' || card.status === 'deactivated'">
          (it stays {{ card.status }})</template
        >.
      </ReasonDialog>
      <CardReassignDialog
        v-model:visible="reassigning"
        :card="card"
        :loading="reassign.isPending.value"
        :error="reassign.error.value"
        @confirm="confirmReassign"
      />
      <ConfirmTyped
        v-model:visible="deleting"
        :title="`Delete ${card.serial}?`"
        :phrase="card.serial"
        action-label="Delete card"
        :loading="remove.isPending.value"
        :error="remove.error.value ? errorMessage(remove.error.value) : ''"
        @confirm="confirmDelete"
      >
        This removes {{ card.serial }} from the inventory. It can’t be undone; the serial can be
        added again in a new batch.
      </ConfirmTyped>
    </template>
  </main>
</template>
