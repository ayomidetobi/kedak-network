<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage, NotFoundError } from '../../../services/errors'
import { formatDate, formatRelative } from '../../../utils/format'
import ConfirmTyped from '../components/ConfirmTyped.vue'
import DemoDeclineDialog from '../components/demo/DemoDeclineDialog.vue'
import StatusBadge from '../components/StatusBadge.vue'
import {
  useApproveDemoRequest,
  useDeclineDemoRequest,
  useDemoRequest,
  useResendDemoLink,
  useRevokeDemoRequest,
} from '../queries/demoRequests'
import type { DemoAccessInfo } from '../types'

/**
 * One demo request (/ops/demo-requests/:id): who asked, their message, and the demo access once
 * approved. Ops and admins approve (emails the one-time link), decline (note emailed only when
 * asked), revoke a live demo (type the email to confirm) and resend the link once.
 */
const route = useRoute()
const toast = useToast()
const id = computed(() => String(route.params.id))
const query = useDemoRequest(id)
const request = computed(() => query.data.value ?? null)
const loading = computed(() => query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.error.value && !notFound.value
    ? errorMessage(query.error.value, 'The request couldn’t load.')
    : '',
)
const can = computed(() => request.value?.permissions)
const access = computed(() => request.value?.access ?? null)

function done(summary: string) {
  toast.add({ severity: 'success', summary, life: 2400 })
}

const ACCESS_STATES: Record<DemoAccessInfo['state'], string> = {
  unused: 'Link sent, not opened yet',
  active: 'Demo running',
  ended: 'Demo ended',
  revoked: 'Revoked',
  expired: 'Link expired unused',
}

// Ticks once a minute so the resend cooldown releases itself.
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 30_000)
onBeforeUnmount(() => clearInterval(timer))
const cooling = computed(() => {
  const at = access.value?.resendAvailableAt
  return Boolean(at && new Date(at).getTime() > now.value)
})

const approve = useApproveDemoRequest()
const approveError = ref('')
async function onApprove() {
  approveError.value = ''
  try {
    await approve.mutateAsync(id.value)
    done('Approved: the sign-in link is on its way')
  } catch (error) {
    approveError.value = errorMessage(error, 'The request couldn’t be approved.')
  }
}

const declineOpen = ref(false)
const decline = useDeclineDemoRequest()
async function onDecline(input: { note: string; sendNote: boolean }) {
  try {
    await decline.mutateAsync({ id: id.value, ...input })
    declineOpen.value = false
    done(input.sendNote ? 'Declined and note sent' : 'Declined')
  } catch {
    // shown in the dialog
  }
}

const revokeOpen = ref(false)
const revoke = useRevokeDemoRequest()
const revokeError = computed(() =>
  revoke.error.value ? errorMessage(revoke.error.value, 'The demo couldn’t be revoked.') : '',
)
async function onRevoke() {
  try {
    await revoke.mutateAsync({ id: id.value })
    revokeOpen.value = false
    done('Demo revoked')
  } catch {
    // shown in the dialog
  }
}

const resend = useResendDemoLink()
const resendError = ref('')
async function onResend() {
  resendError.value = ''
  try {
    await resend.mutateAsync(id.value)
    done('New link sent')
  } catch (error) {
    resendError.value = errorMessage(error, 'The link couldn’t be resent.')
  }
}

function openDecline() {
  decline.reset()
  declineOpen.value = true
}
function openRevoke() {
  revoke.reset()
  revokeOpen.value = true
}
const hasActions = computed(
  () =>
    can.value && (can.value.approve || can.value.decline || can.value.revoke || can.value.resend),
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-demo-request-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / DEMO REQUESTS"
      :title="request ? `${request.name}.` : loading ? 'Demo request.' : 'Request not found.'"
      intro="A request for the read-only Kedak Connect demo."
    >
      <template #below>
        <TextLink :to="{ name: 'ops-demo-requests' }" direction="back">All demo requests</TextLink>
      </template>
    </PageHeader>

    <NoticePanel v-if="notFound" tone="warning" title="That request no longer exists">
      <p>It may have been removed.</p>
    </NoticePanel>
    <NoticePanel v-else-if="loadError" tone="warning" title="The request couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <div v-else class="order-layout ops-demo-layout">
      <div class="order-primary">
        <section class="info-card ops-panel" aria-labelledby="ops-demo-request-info">
          <div class="ops-panel-head">
            <h2 id="ops-demo-request-info">Request</h2>
            <StatusBadge kind="demo" :status="request?.status" :loading="loading" />
          </div>
          <dl class="ops-facts">
            <div>
              <dt>Email</dt>
              <dd>
                <SkeletonText v-if="loading" width="11rem" />
                <template v-else>{{ request?.email }}</template>
              </dd>
            </div>
            <div>
              <dt>Company</dt>
              <dd>
                <SkeletonText v-if="loading" width="8rem" />
                <template v-else>{{ request?.company }}</template>
              </dd>
            </div>
            <div>
              <dt>Team size</dt>
              <dd>
                <SkeletonText v-if="loading" width="4rem" />
                <template v-else>{{ request?.teamSize }} people</template>
              </dd>
            </div>
            <div>
              <dt>Received</dt>
              <dd>
                <SkeletonText v-if="loading" width="7rem" />
                <template v-else-if="request"
                  >{{ formatDate(request.createdAt) }} ·
                  {{ formatRelative(request.createdAt) }}</template
                >
              </dd>
            </div>
            <div>
              <dt>From page</dt>
              <dd>
                <SkeletonText v-if="loading" width="4rem" />
                <template v-else>{{ request?.source ?? '—' }}</template>
              </dd>
            </div>
            <div v-if="loading || request?.decidedAt">
              <dt>Decided</dt>
              <dd>
                <SkeletonText v-if="loading" width="9rem" />
                <template v-else-if="request?.decidedAt"
                  >{{ formatDate(request.decidedAt)
                  }}<template v-if="request.decidedBy">
                    by {{ request.decidedBy.name }}</template
                  ></template
                >
              </dd>
            </div>
          </dl>
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-demo-request-message">
          <div class="ops-panel-head">
            <h2 id="ops-demo-request-message">Message</h2>
          </div>
          <p v-if="loading" class="ops-demo-message"><SkeletonText width="80%" /></p>
          <p v-else-if="request?.message" class="ops-demo-message">{{ request.message }}</p>
          <p v-else class="settings-note">No message.</p>
          <p v-if="request?.declineNote" class="settings-note">
            Decline note: “{{ request.declineNote }}”
          </p>
        </section>

        <section
          v-if="loading || access"
          class="info-card ops-panel"
          aria-labelledby="ops-demo-request-access"
        >
          <div class="ops-panel-head">
            <h2 id="ops-demo-request-access">Demo access</h2>
          </div>
          <dl class="ops-facts">
            <div>
              <dt>State</dt>
              <dd>
                <SkeletonText v-if="loading" width="8rem" />
                <template v-else-if="access">{{ ACCESS_STATES[access.state] }}</template>
              </dd>
            </div>
            <div>
              <dt>Link valid until</dt>
              <dd>
                <SkeletonText v-if="loading" width="7rem" />
                <template v-else-if="access">{{ formatDate(access.linkExpiresAt) }}</template>
              </dd>
            </div>
            <div v-if="loading || access?.firstUsedAt">
              <dt>Opened</dt>
              <dd>
                <SkeletonText v-if="loading" width="7rem" />
                <template v-else-if="access?.firstUsedAt">{{
                  formatDate(access.firstUsedAt)
                }}</template>
              </dd>
            </div>
            <div v-if="loading || access?.endsAt">
              <dt>Ends</dt>
              <dd>
                <SkeletonText v-if="loading" width="7rem" />
                <template v-else-if="access?.endsAt">{{ formatDate(access.endsAt) }}</template>
              </dd>
            </div>
            <div>
              <dt>Emails sent</dt>
              <dd>
                <SkeletonText v-if="loading" width="2rem" />
                <template v-else-if="access">{{ access.sends }} of 2</template>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="ops-demo-request-actions">
          <div class="ops-panel-head">
            <h2 id="ops-demo-request-actions">Decision</h2>
          </div>
          <div v-if="loading" class="ops-card-action-list" aria-hidden="true">
            <span class="ops-card-action-skeleton"><SkeletonText width="9rem" /></span>
          </div>
          <template v-else-if="request && can">
            <div v-if="hasActions" class="ops-card-action-list">
              <Button
                v-if="can.approve"
                class="kedak-action"
                icon="pi pi-check"
                label="Approve and send link"
                :loading="approve.isPending.value"
                @click="onApprove"
              />
              <ActionButton
                v-if="can.decline"
                kind="delete"
                icon="pi pi-times-circle"
                label="Decline"
                full
                @click="openDecline"
              />
              <ActionButton
                v-if="can.resend"
                kind="edit"
                icon="pi pi-send"
                label="Resend link"
                full
                :disabled="cooling"
                :loading="resend.isPending.value"
                :title="cooling ? 'Wait 10 minutes after the last email' : undefined"
                @click="onResend"
              />
              <ActionButton
                v-if="can.revoke"
                kind="delete"
                icon="pi pi-ban"
                label="Revoke demo"
                full
                @click="openRevoke"
              />
            </div>
            <p v-else class="settings-note">No actions: this request is {{ request.status }}.</p>
            <p v-if="approveError || resendError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ approveError || resendError }}</span>
            </p>
            <p v-if="can.approve" class="settings-note">
              Approving emails a one-time sign-in link (valid 72 hours). The demo is read-only and
              ends 7 days after it’s opened.
            </p>
            <p v-if="can.resend && access?.sends === 1" class="settings-note">
              Resending replaces the link (the old one stops working). Once only.
            </p>
          </template>
        </section>
      </aside>
    </div>

    <template v-if="request">
      <DemoDeclineDialog
        v-model:visible="declineOpen"
        :email="request.email"
        :loading="decline.isPending.value"
        :error="decline.error.value"
        @confirm="onDecline"
      />
      <ConfirmTyped
        v-model:visible="revokeOpen"
        title="Revoke this demo?"
        :phrase="request.email"
        action-label="Revoke demo"
        :loading="revoke.isPending.value"
        :error="revokeError"
        @confirm="onRevoke"
      >
        The link stops working and an open demo session ends within a minute. It can’t be undone.
      </ConfirmTyped>
    </template>
  </main>
</template>
