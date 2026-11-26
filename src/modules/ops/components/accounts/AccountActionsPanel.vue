<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { errorMessage, fieldError } from '../../../../services/errors'
import { formatDateTime } from '../../../../utils/format'
import {
  useDeleteAccount,
  useReactivateAccount,
  useSendPasswordReset,
  useSuspendAccount,
} from '../../queries/accounts'
import type { OpsAccountRecord } from '../../types'
import ConfirmTyped from '../ConfirmTyped.vue'
import ReasonDialog from './ReasonDialog.vue'

/**
 * Account-level staff actions (`.person-action` rows): suspend / reactivate (reason, confirmed),
 * send ONE password reset email (10-minute cooldown shown), and, for administrators, delete the
 * account's Connect data (type the email to confirm; blocked with the reason the API gives).
 */
const props = withDefaults(
  defineProps<{ account?: OpsAccountRecord | null; loading?: boolean }>(),
  { account: null, loading: false },
)

const router = useRouter()
const toast = useToast()
const can = computed<Record<string, boolean>>(() => props.account?.permissions ?? {})
const suspended = computed(() => props.account?.status === 'suspended')

// Ticks so the cooldown text counts down without a refetch.
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 15_000)
onBeforeUnmount(() => clearInterval(timer))

// --- Suspend / reactivate ------------------------------------------------------------------
const statusOpen = ref(false)
const statusError = ref('')
const statusFieldError = ref('')
const suspend = useSuspendAccount()
const reactivate = useReactivateAccount()
const statusBusy = computed(() => suspend.isPending.value || reactivate.isPending.value)

function openStatus() {
  statusError.value = ''
  statusFieldError.value = ''
  statusOpen.value = true
}
async function confirmStatus(reason: string) {
  if (!props.account) return
  statusError.value = ''
  statusFieldError.value = ''
  try {
    if (suspended.value) {
      await reactivate.mutateAsync({ id: props.account.id, reason })
      toast.add({ severity: 'success', summary: 'Account reactivated', life: 2400 })
    } else {
      await suspend.mutateAsync({ id: props.account.id, reason })
      toast.add({ severity: 'success', summary: 'Account suspended', life: 2400 })
    }
    statusOpen.value = false
  } catch (error) {
    statusFieldError.value = fieldError(error, 'reason')
    if (!statusFieldError.value) statusError.value = errorMessage(error, 'That didn’t work.')
  }
}

// --- Password reset --------------------------------------------------------------------------
const reset = useSendPasswordReset()
const resetNotice = ref('')
const resetError = ref('')
watch(
  () => props.account?.id,
  () => {
    resetNotice.value = ''
    resetError.value = ''
  },
)
const cooldownMinutes = computed(() => {
  const at = props.account?.passwordResetAvailableAt
  if (!at) return 0
  const ms = Date.parse(at) - now.value
  return ms > 0 ? Math.max(1, Math.ceil(ms / 60_000)) : 0
})
const resetBlocked = computed(() => {
  const account = props.account
  if (!account) return ''
  if (account.status === 'suspended') return 'Reactivate the account first.'
  if (account.provider === 'google') return 'Signs in with Google: there’s no password to reset.'
  if (cooldownMinutes.value) return `Sent recently. Next one in ${cooldownMinutes.value} min.`
  return ''
})
const resetHint = computed(() => {
  if (resetBlocked.value) return resetBlocked.value
  const sent = props.account?.passwordResetSentAt
  return sent
    ? `One email per click. Last sent ${formatDateTime(sent)}.`
    : 'One email with a link to choose a new password.'
})
async function sendReset() {
  if (!props.account || reset.isPending.value || resetBlocked.value) return
  resetNotice.value = ''
  resetError.value = ''
  try {
    const result = await reset.mutateAsync(props.account.id)
    now.value = Date.now()
    resetNotice.value = `Password reset link sent to ${result.sentTo}.`
  } catch (error) {
    resetError.value = errorMessage(error, 'The email couldn’t be sent.')
  }
}

// --- Delete (admin) ----------------------------------------------------------------------------
const deleting = ref(false)
const deleteError = ref('')
const remove = useDeleteAccount()
async function confirmDelete() {
  if (!props.account) return
  deleteError.value = ''
  const label = props.account.name || props.account.email
  try {
    await remove.mutateAsync(props.account.id)
    deleting.value = false
    toast.add({ severity: 'success', summary: `Connect data deleted for ${label}`, life: 2600 })
    void router.push({ name: 'ops-accounts' })
  } catch (error) {
    deleteError.value = errorMessage(error, 'The Connect data couldn’t be deleted.')
  }
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-account-actions">
    <h2 id="ops-account-actions">Account actions</h2>
    <div class="person-actions">
      <template v-if="props.loading || !props.account">
        <div v-for="row in 2" :key="row" class="person-action" aria-hidden="true">
          <i class="pi pi-circle" aria-hidden="true"></i>
          <span>
            <strong><SkeletonText width="9rem" /></strong>
            <small><SkeletonText width="12rem" /></small>
          </span>
        </div>
      </template>
      <template v-else>
        <button
          v-if="can.canSuspend"
          type="button"
          class="person-action"
          :class="{ 'ops-acct-danger-action': !suspended }"
          :disabled="statusBusy"
          @click="openStatus"
        >
          <i :class="suspended ? 'pi pi-replay' : 'pi pi-ban'" aria-hidden="true"></i>
          <span>
            <strong>{{ suspended ? 'Reactivate account' : 'Suspend account' }}</strong>
            <small>{{
              suspended
                ? 'Brings back their Kedak Connect workspace and public pages.'
                : 'Blocks Kedak Connect (workspace and public pages). Their Kedak shop account is not affected.'
            }}</small>
          </span>
        </button>
        <button
          v-if="can.canResetPassword"
          type="button"
          class="person-action"
          :class="{ 'is-loading': reset.isPending.value }"
          :disabled="Boolean(resetBlocked) || reset.isPending.value"
          @click="sendReset"
        >
          <i class="pi pi-key" aria-hidden="true"></i>
          <span>
            <strong>Send password reset</strong>
            <small>{{ resetHint }}</small>
          </span>
        </button>
      </template>
    </div>
    <p v-if="resetNotice" class="settings-note person-sent" role="status">
      <i class="pi pi-check-circle" aria-hidden="true"></i> {{ resetNotice }}
    </p>
    <p v-if="resetError" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ resetError }}</span>
    </p>

    <div v-if="props.account && can.canDelete" class="ops-acct-delete">
      <h3>Delete Connect data</h3>
      <p class="settings-hint person-copy">
        Permanently removes their Kedak Connect data: profiles, contacts, leads, integrations and
        team seats. Their NFC cards are released and deactivated. Their Kedak account and shop
        orders stay. This can’t be undone, so consider suspending instead.
      </p>
      <p v-if="props.account.deleteBlockedReason" class="settings-note" role="note">
        <i class="pi pi-lock" aria-hidden="true"></i> {{ props.account.deleteBlockedReason }}
      </p>
      <Button
        class="kedak-outline-action person-full person-danger-soft"
        severity="secondary"
        outlined
        icon="pi pi-trash"
        label="Delete Connect data…"
        :disabled="Boolean(props.account.deleteBlockedReason)"
        @click="((deleteError = ''), (deleting = true))"
      />
    </div>

    <ReasonDialog
      v-if="props.account"
      v-model:visible="statusOpen"
      :title="suspended ? 'Reactivate this account?' : 'Suspend this account?'"
      :action-label="suspended ? 'Reactivate' : 'Suspend'"
      :action-icon="suspended ? 'pi pi-replay' : 'pi pi-ban'"
      :danger="!suspended"
      :loading="statusBusy"
      :error="statusError"
      :field-error="statusFieldError"
      @confirm="confirmStatus"
    >
      <p v-if="suspended">
        {{ props.account.name }} can use Kedak Connect again, and their public profiles and NFC card
        taps work again.
      </p>
      <p v-else>
        Blocks Kedak Connect (workspace and public pages): their profiles and NFC card taps show
        “unavailable”. Their Kedak shop account is not affected. Nothing is deleted; you can
        reactivate at any time.
      </p>
    </ReasonDialog>

    <ConfirmTyped
      v-if="props.account"
      v-model:visible="deleting"
      title="Delete this account’s Connect data?"
      :phrase="props.account.email"
      action-label="Delete forever"
      :loading="remove.isPending.value"
      :error="deleteError"
      @confirm="confirmDelete"
    >
      This permanently deletes the Kedak Connect data of {{ props.account.name }}: their
      {{ props.account.profiles.length }}
      {{ props.account.profiles.length === 1 ? 'profile' : 'profiles' }}, contacts, leads and
      integrations. Their cards are released. Their Kedak account and shop orders stay. It can’t be
      undone.
    </ConfirmTyped>
  </section>
</template>
