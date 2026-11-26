<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import BarsLoader from '../../../../components/BarsLoader.vue'
import { errorMessage, fieldError } from '../../../../services/errors'
import { useDebouncedSearch } from '../../composables/usePagedQuery'
import { useCardAccountSearch } from '../../queries/cards'
import PlanBadge from '../PlanBadge.vue'
import type { OpsCardDetail } from '../../types'

/**
 * Move a card to another account: search accounts by email or name, pick one, give a reason.
 * Emits `confirm` with the account id and reason; the parent runs the mutation and closes it.
 */
const props = withDefaults(
  defineProps<{ card: OpsCardDetail; loading?: boolean; error?: unknown }>(),
  { loading: false, error: undefined },
)
const emit = defineEmits<{ confirm: [input: { accountId: string; reason: string }] }>()
const visible = defineModel<boolean>('visible', { default: false })

const id = useId()
const { search, term, searching } = useDebouncedSearch()
const results = useCardAccountSearch(term)
const selected = ref<string | null>(null)
const reason = ref('')
const local = ref<Record<string, string>>({})

watch(visible, (open) => {
  if (!open) return
  search.value = ''
  selected.value = null
  reason.value = ''
  local.value = {}
})

const options = computed(() => results.data.value ?? [])
const err = (field: string) => local.value[field] || fieldError(props.error, field)
const formError = computed(() =>
  props.error && !fieldError(props.error, 'accountId') && !fieldError(props.error, 'reason')
    ? errorMessage(props.error)
    : '',
)

function submit() {
  local.value = {}
  if (!selected.value) local.value.accountId = 'Choose an account.'
  if (!reason.value.trim()) local.value.reason = 'Give a reason for the audit log.'
  if (Object.keys(local.value).length || props.loading) return
  emit('confirm', { accountId: selected.value!, reason: reason.value.trim() })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="`Reassign ${props.card.serial}`"
    class="profiles-dialog ops-reassign-dialog"
    :style="{ width: 'min(520px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <p class="ops-confirm-copy">
        The new owner gets the card without a profile (they choose one in the app) and the tap count
        starts again.
        <template v-if="props.card.owner"> {{ props.card.owner.email }} loses it.</template>
      </p>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-search`"
            v-model="search"
            type="search"
            autocomplete="off"
            :invalid="Boolean(err('accountId'))"
          />
          <label :for="`${id}-search`">Search accounts by email or name</label>
        </FloatLabel>
        <small v-if="err('accountId')" class="ops-field-error" role="alert">{{
          err('accountId')
        }}</small>
      </div>
      <div class="ops-account-picker" aria-live="polite">
        <p v-if="searching || results.isFetching.value" class="settings-note">
          <BarsLoader label="Searching" /> Searching…
        </p>
        <p v-else-if="term.length > 1 && !options.length" class="settings-note">
          No accounts match “{{ term }}”.
        </p>
        <p v-else-if="term.length < 2" class="settings-note">Type at least two characters.</p>
        <fieldset v-if="options.length" class="ops-account-options">
          <legend class="visually-hidden">Accounts</legend>
          <label
            v-for="account in options"
            :key="account.id"
            class="people-check"
            :class="{
              'is-active': selected === account.id,
              'is-disabled': account.status !== 'active',
            }"
          >
            <input
              v-model="selected"
              type="radio"
              :value="account.id"
              :name="`${id}-account`"
              :disabled="account.status !== 'active' || account.id === props.card.owner?.id"
            />
            <span>
              <strong>{{ account.name }}</strong>
              <small
                >{{ account.email
                }}<template v-if="account.status !== 'active'"> · suspended</template
                ><template v-if="account.id === props.card.owner?.id">
                  · current owner</template
                ></small
              >
            </span>
            <PlanBadge :plan="account.plan" />
          </label>
        </fieldset>
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            :id="`${id}-reason`"
            v-model="reason"
            rows="2"
            auto-resize
            maxlength="300"
            :invalid="Boolean(err('reason'))"
          />
          <label :for="`${id}-reason`">Reason</label>
        </FloatLabel>
        <small v-if="err('reason')" class="ops-field-error" role="alert">{{ err('reason') }}</small>
      </div>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <Button
          type="submit"
          class="kedak-action"
          icon="pi pi-arrow-right-arrow-left"
          label="Reassign card"
          :loading="props.loading"
        />
        <button type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
