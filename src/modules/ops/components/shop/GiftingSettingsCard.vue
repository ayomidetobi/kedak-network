<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import ToggleSwitch from 'primevue/toggleswitch'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { errorMessage, fieldError } from '../../../../services/errors'
import { confirmAction, formatDateTime } from '../../../../utils/format'
import { useStaffGiftingSettings, useUpdateGiftingSettings } from '../../queries/gifting'
import { GIFT_VALID_MONTHS } from '../../services/gifting'

/**
 * Gifting settings (Ops → Shop → Gifting): the checkout gift option on or off, and how long new
 * Pro gift codes stay redeemable. Admins edit; ops staff see the values.
 */
const toast = useToast()
const query = useStaffGiftingSettings()
const save = useUpdateGiftingSettings()
const data = computed(() => query.data.value ?? null)

const enabled = ref(true)
const months = ref('')
function fill() {
  if (!data.value) return
  enabled.value = data.value.giftingEnabled
  months.value = String(data.value.giftCodeValidMonths)
}
watch(data, fill, { immediate: true })

const dirty = computed(
  () =>
    Boolean(data.value) &&
    (enabled.value !== data.value!.giftingEnabled ||
      months.value.trim() !== String(data.value!.giftCodeValidMonths)),
)
const monthsError = ref('')
const formError = ref('')

async function submit() {
  if (!data.value || !dirty.value) return
  formError.value = ''
  monthsError.value = ''
  const value = months.value.trim()
  if (
    !/^\d+$/.test(value) ||
    Number(value) < GIFT_VALID_MONTHS.min ||
    Number(value) > GIFT_VALID_MONTHS.max
  ) {
    monthsError.value = `A whole number of months from ${GIFT_VALID_MONTHS.min} to ${GIFT_VALID_MONTHS.max}.`
    return
  }
  if (
    data.value.giftingEnabled &&
    !enabled.value &&
    !confirmAction(
      'Turn gifting off?\n\nThe “This order is a gift” option disappears from checkout. Gift bundles stay on sale, and codes already issued still work.',
    )
  )
    return
  try {
    await save.mutateAsync({ giftingEnabled: enabled.value, giftCodeValidMonths: Number(value) })
    toast.add({ severity: 'success', summary: 'Gifting settings saved', life: 2400 })
  } catch (error) {
    monthsError.value = fieldError(error, 'giftCodeValidMonths')
    formError.value = monthsError.value
      ? ''
      : errorMessage(error, 'The settings couldn’t be saved.')
  }
}

function reset() {
  monthsError.value = ''
  formError.value = ''
  fill()
}
</script>

<template>
  <section class="info-card ops-panel ops-gifting-settings" aria-labelledby="ops-gifting-title">
    <div class="ops-panel-head">
      <h2 id="ops-gifting-title">Settings</h2>
      <span v-if="!data" class="settings-badge" aria-hidden="true"
        ><SkeletonText width="3rem"
      /></span>
      <span v-else class="settings-badge" :class="data.giftingEnabled ? 'is-ok' : 'is-warn'">{{
        data.giftingEnabled ? 'Gifting on' : 'Gifting off'
      }}</span>
    </div>

    <p v-if="query.isError.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      ><span>{{ errorMessage(query.error.value, 'The settings couldn’t load.') }}</span>
    </p>

    <form
      v-else-if="!data || data.canEdit"
      class="ops-gifting-form"
      novalidate
      :aria-busy="!data || undefined"
      @submit.prevent="submit"
    >
      <div class="ops-gifting-toggle">
        <ToggleSwitch
          v-model="enabled"
          input-id="ops-gifting-enabled"
          :disabled="!data"
          aria-describedby="ops-gifting-enabled-note"
        />
        <label for="ops-gifting-enabled">
          <strong>Gift option at checkout</strong>
          <small id="ops-gifting-enabled-note"
            >“This order is a gift” with recipient, message and hidden prices. Gift bundles stay on
            sale either way.</small
          >
        </label>
      </div>
      <div class="people-field ops-gifting-months">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            id="ops-gifting-months"
            v-model="months"
            inputmode="numeric"
            maxlength="2"
            :disabled="!data"
            :invalid="Boolean(monthsError)"
            aria-describedby="ops-gifting-months-note"
          />
          <label for="ops-gifting-months">Gift codes valid for (months)</label>
        </FloatLabel>
        <small v-if="monthsError" class="ops-field-error">{{ monthsError }}</small>
        <small v-else id="ops-gifting-months-note" class="ops-field-hint"
          >From {{ GIFT_VALID_MONTHS.min }} to {{ GIFT_VALID_MONTHS.max }}. Applies to codes issued
          from now on.</small
        >
      </div>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
      </p>
      <div class="ops-form-actions">
        <ActionButton
          kind="save"
          type="submit"
          label="Save settings"
          :loading="save.isPending.value"
          :disabled="!dirty"
        />
        <ActionButton
          kind="cancel"
          type="button"
          :disabled="!dirty || save.isPending.value"
          @click="reset"
        />
      </div>
    </form>

    <template v-else>
      <dl class="ops-facts">
        <div>
          <dt>Gift option at checkout</dt>
          <dd>{{ data.giftingEnabled ? 'On' : 'Off' }}</dd>
        </div>
        <div>
          <dt>Gift codes valid for</dt>
          <dd>{{ data.giftCodeValidMonths }} months</dd>
        </div>
      </dl>
      <p class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Only an administrator can change these.</span>
      </p>
    </template>

    <p v-if="data?.updatedAt" class="ops-panel-meta">
      Last changed {{ formatDateTime(data.updatedAt) }}
    </p>
  </section>
</template>
