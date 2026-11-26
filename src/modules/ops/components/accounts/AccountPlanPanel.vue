<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../../components/ActionButton.vue'
import TextLink from '../../../../components/TextLink.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { errorMessage, ServiceError } from '../../../../services/errors'
import { formatDate } from '../../../../utils/format'
import { formatMoney } from '../../format'
import { useCompPlan, useEndComp } from '../../queries/accounts'
import type { CompPlanInput, OpsAccountRecord } from '../../types'
import PlanBadge from '../PlanBadge.vue'
import StatusBadge from '../StatusBadge.vue'
import EndDateField from './EndDateField.vue'
import ReasonDialog from './ReasonDialog.vue'

/**
 * Current plan and the subscription behind it, with a link to Subscriptions. Administrators can
 * give a plan at no charge (a comp: manual provider) and end it; ops see this read-only.
 */
const props = withDefaults(
  defineProps<{ account?: OpsAccountRecord | null; loading?: boolean }>(),
  { account: null, loading: false },
)

const toast = useToast()
const sub = computed(() => props.account?.subscription ?? null)
const comp = computed(() => sub.value?.comp ?? null)
const canComp = computed(() => Boolean(props.account?.permissions.canComp))

/** Why a comp can't be given right now (admin view), or '' when it can. */
const compBlocked = computed(() => {
  const s = sub.value
  if (!s) return ''
  if (s.viaTeam) return `The plan comes from ${s.viaTeam.name}’s team. Change it on the team owner.`
  if (s.provider === 'stripe') return 'This account pays through Stripe, so a plan can’t be given.'
  return ''
})

const renewLabel = computed(() => {
  const s = sub.value
  if (!s) return ''
  return s.comp || s.cancelAtPeriodEnd ? 'Ends' : 'Renews'
})

// --- Give a plan (admin) ---------------------------------------------------------------------
const giving = ref(false)
const plan = ref<CompPlanInput['plan']>('pro')
const endsAt = ref<string | null>(null)
const reason = ref('')
const errors = ref<{ plan?: string; endsAt?: string; reason?: string; form?: string }>({})
const endField = ref<InstanceType<typeof EndDateField> | null>(null)
const planId = useId()
const reasonId = useId()
const planOptions = [
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
]
const give = useCompPlan()

function openGive() {
  plan.value = comp.value?.plan ?? 'pro'
  reason.value = ''
  errors.value = {}
  endField.value?.reset()
  giving.value = true
}
watch(
  () => props.account?.id,
  () => (giving.value = false),
)

async function submitGive() {
  if (!props.account) return
  errors.value = {}
  if (!reason.value.trim()) errors.value.reason = 'Add a reason.'
  if (errors.value.reason) return
  try {
    await give.mutateAsync({
      id: props.account.id,
      input: { plan: plan.value, endsAt: endsAt.value, reason: reason.value.trim() },
    })
    toast.add({
      severity: 'success',
      summary: `${plan.value === 'pro' ? 'Pro' : 'Team'} plan given`,
      life: 2400,
    })
    giving.value = false
  } catch (error) {
    if (error instanceof ServiceError && Object.keys(error.fields).length) {
      errors.value = { ...error.fields }
    } else {
      errors.value = { form: errorMessage(error, 'The plan couldn’t be given.') }
    }
  }
}

// --- End comp (admin) --------------------------------------------------------------------------
const ending = ref(false)
const endError = ref('')
const end = useEndComp()
async function confirmEnd(note: string) {
  if (!props.account) return
  endError.value = ''
  try {
    await end.mutateAsync({ id: props.account.id, reason: note })
    toast.add({ severity: 'success', summary: 'Comped plan ended', life: 2400 })
    ending.value = false
  } catch (error) {
    endError.value = errorMessage(error, 'The plan couldn’t be ended.')
  }
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-account-plan">
    <div class="ops-panel-head">
      <h2 id="ops-account-plan">Plan &amp; subscription</h2>
      <TextLink
        v-if="props.account"
        :to="{ name: 'ops-subscriptions', query: { q: props.account.email } }"
        >Subscriptions</TextLink
      >
    </div>

    <dl class="ops-facts settings-facts">
      <div>
        <dt>Plan</dt>
        <dd>
          <PlanBadge v-if="props.loading || !props.account" loading />
          <PlanBadge v-else :plan="props.account.plan" />
        </dd>
      </div>
      <div>
        <dt>Subscription</dt>
        <dd>
          <SkeletonText v-if="props.loading" width="9rem" />
          <template v-else-if="sub">
            <StatusBadge kind="subscription" :status="sub.status" />
            <span class="ops-acct-sub-copy">
              {{
                sub.viaTeam
                  ? `Team member, billed to ${sub.viaTeam.name}`
                  : sub.comp
                    ? 'Given by Kedak (no charge)'
                    : `${formatMoney(sub.amount)} / ${sub.interval}`
              }}
            </span>
          </template>
          <template v-else>None (Free)</template>
        </dd>
      </div>
      <div v-if="props.loading || sub">
        <dt>{{ props.loading ? 'Renews' : renewLabel }}</dt>
        <dd>
          <SkeletonText v-if="props.loading" width="6rem" />
          <template v-else-if="sub?.comp">{{
            sub.comp.endsAt ? formatDate(sub.comp.endsAt) : 'No end date'
          }}</template>
          <template v-else-if="sub">{{
            sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : 'Not set'
          }}</template>
        </dd>
      </div>
      <div v-if="comp && (comp.reason || comp.grantedBy)">
        <dt>Given by</dt>
        <dd>
          {{ comp.grantedBy ?? 'Kedak'
          }}<template v-if="comp.grantedAt"> · {{ formatDate(comp.grantedAt) }}</template
          ><template v-if="comp.reason"> · “{{ comp.reason }}”</template>
        </dd>
      </div>
    </dl>

    <template v-if="props.account && !props.loading">
      <template v-if="canComp">
        <p v-if="compBlocked" class="settings-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i> {{ compBlocked }}
        </p>

        <form
          v-else-if="giving"
          class="ops-acct-form"
          novalidate
          aria-label="Give a plan"
          @submit.prevent="submitGive"
        >
          <div class="people-field">
            <label class="people-label" :for="planId">Plan</label>
            <Select
              v-model="plan"
              :input-id="planId"
              :options="planOptions"
              option-label="label"
              option-value="value"
              class="kedak-select"
              :invalid="Boolean(errors.plan)"
            />
            <small v-if="errors.plan" class="ops-field-error">{{ errors.plan }}</small>
          </div>
          <EndDateField ref="endField" v-model="endsAt" :error="errors.endsAt" />
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <Textarea
                :id="reasonId"
                v-model="reason"
                rows="2"
                maxlength="500"
                auto-resize
                :invalid="Boolean(errors.reason)"
              />
              <label :for="reasonId">Reason (partner, goodwill, ticket…)</label>
            </FloatLabel>
            <small v-if="errors.reason" class="ops-field-error">{{ errors.reason }}</small>
          </div>
          <p v-if="errors.form" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span>{{ errors.form }}</span>
          </p>
          <p class="settings-note">
            No charge. The account keeps the plan until the end date, or until you end it.
          </p>
          <div class="people-add-actions">
            <ActionButton kind="cancel" type="button" @click="giving = false" />
            <Button
              type="submit"
              class="kedak-action"
              icon="pi pi-gift"
              :label="comp ? 'Update plan' : 'Give plan'"
              :loading="give.isPending.value"
            />
          </div>
        </form>

        <div v-else class="ops-acct-buttons">
          <ActionButton
            kind="edit"
            icon="pi pi-gift"
            :label="comp ? 'Change comped plan' : 'Give a plan'"
            @click="openGive"
          />
          <ActionButton
            v-if="comp"
            kind="delete"
            icon="pi pi-times-circle"
            label="End comp"
            @click="((endError = ''), (ending = true))"
          />
        </div>
      </template>
      <p v-else class="settings-note">
        <i class="pi pi-lock" aria-hidden="true"></i>
        Only an administrator can give or end a plan.
      </p>
    </template>

    <ReasonDialog
      v-model:visible="ending"
      title="End the comped plan?"
      action-label="End comp"
      action-icon="pi pi-times-circle"
      danger
      :required="false"
      reason-label="Note for the audit log"
      :loading="end.isPending.value"
      :error="endError"
      @confirm="confirmEnd"
    >
      <p>The account drops to Free now and paid features stop working. Nothing is deleted.</p>
    </ReasonDialog>
  </section>
</template>
