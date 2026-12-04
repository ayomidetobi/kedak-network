<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import BarsLoader from '../../../components/BarsLoader.vue'
import CopyButton from '../../../components/CopyButton.vue'
import PageHeader from '../../../components/PageHeader.vue'
import { errorMessage, fieldError } from '../../../services/errors'
import {
  confirmStaffMfa,
  startStaffMfaSetup,
  verifyStaffMfa,
  type StaffMfaSetup,
} from '../../../services/staffMfa'
import { useAuthStore } from '../../../stores/auth'
import type { Account } from '../../../types/network'

/**
 * Shown by OpsLayout instead of any Ops page while the staff session owes a two-step code.
 * First time: scan the QR code, confirm one code, save the recovery codes. Afterwards: one
 * 6-digit code (or a recovery code) per sign-in, asked again after 12 hours.
 */
const auth = useAuthStore()
const enabled = computed(() => Boolean(auth.account?.staffMfa?.enabled))

const setup = ref<StaffMfaSetup | null>(null)
const qrSrc = computed(() =>
  setup.value ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(setup.value.qrSvg)}` : '',
)
const setupError = ref('')
const code = ref('')
const codeError = ref('')
const formError = ref('')
const working = ref(false)
const recoveryCodes = ref<string[]>([])
const pendingAccount = ref<Account | null>(null)

async function loadSetup() {
  setupError.value = ''
  try {
    setup.value = await startStaffMfaSetup()
  } catch (err) {
    setupError.value = errorMessage(err, 'The setup couldn’t start. Reload the page to try again.')
  }
}

onMounted(() => {
  if (!enabled.value) void loadSetup()
})

async function submit() {
  const value = code.value.replace(/\s+/g, '')
  codeError.value = ''
  formError.value = ''
  if (!value) {
    codeError.value = enabled.value
      ? 'Enter the 6-digit code from your authenticator app.'
      : 'Enter the 6-digit code your app shows after scanning.'
    return
  }
  working.value = true
  try {
    if (enabled.value) {
      auth.staffVerified(await verifyStaffMfa(value))
    } else {
      const result = await confirmStaffMfa(value)
      recoveryCodes.value = result.recoveryCodes
      pendingAccount.value = result.account // shown after the codes are saved
    }
  } catch (err) {
    const field = fieldError(err, 'code')
    if (field) codeError.value = field
    else formError.value = errorMessage(err, 'That didn’t work. Please try again.')
  } finally {
    working.value = false
  }
}

function finish() {
  if (pendingAccount.value) auth.staffVerified(pendingAccount.value)
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-two-step">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SECURITY"
      title="Two-step sign-in."
      intro="Ops shows customer data, so staff confirm each sign-in with a code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password and similar)."
    />

    <section
      v-if="recoveryCodes.length"
      class="info-card ops-panel ops-two-step-card"
      aria-labelledby="two-step-codes-title"
    >
      <h2 id="two-step-codes-title">Save your recovery codes</h2>
      <p class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span
          >Each code works once if you lose your phone. Keep them somewhere safe, like a password
          manager. They won’t be shown again.</span
        >
      </p>
      <ul class="ops-two-step-codes">
        <li v-for="item in recoveryCodes" :key="item">
          <code>{{ item }}</code>
        </li>
      </ul>
      <div class="person-action">
        <Button class="kedak-action" label="I’ve saved them, open Ops" @click="finish" />
        <CopyButton :text="recoveryCodes.join('\n')" label="Copy codes" />
      </div>
    </section>

    <section v-else class="info-card ops-panel ops-two-step-card" aria-labelledby="two-step-title">
      <h2 id="two-step-title">
        {{ enabled ? 'Enter your code' : 'Set up your authenticator app' }}
      </h2>

      <template v-if="!enabled">
        <ol class="ops-two-step-steps">
          <li>Open your authenticator app and add an account.</li>
          <li>Scan this QR code, or type the key below.</li>
          <li>Enter the 6-digit code the app shows.</li>
        </ol>
        <p v-if="setupError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ setupError }}</span>
        </p>
        <div v-else-if="!setup" class="ops-two-step-qr is-loading" aria-busy="true">
          <BarsLoader label="Preparing your QR code" />
        </div>
        <div v-else class="ops-two-step-pair">
          <!-- An <img> never runs scripts, whatever the SVG holds. -->
          <img
            class="ops-two-step-qr"
            :src="qrSrc"
            alt="QR code for your authenticator app"
            width="176"
            height="176"
          />
          <div class="ops-two-step-key">
            <small>Key</small>
            <code>{{ setup.secret }}</code>
            <CopyButton :text="setup.secret.replace(/\s+/g, '')" label="Copy key" compact />
          </div>
        </div>
      </template>
      <p v-else class="settings-note">
        <span
          >Open your authenticator app and enter the code for Kedak. Lost your phone? Use one of
          your recovery codes, or ask an admin to reset it.</span
        >
      </p>

      <form class="ops-two-step-form" novalidate @submit.prevent="submit">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              id="two-step-code"
              v-model="code"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="20"
              :invalid="Boolean(codeError)"
              :disabled="!enabled && !setup"
            />
            <label for="two-step-code">{{
              enabled ? 'Code or recovery code' : '6-digit code'
            }}</label>
          </FloatLabel>
          <small v-if="codeError" class="ops-field-error">{{ codeError }}</small>
        </div>
        <p v-if="formError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
        </p>
        <Button
          type="submit"
          class="kedak-action"
          :label="enabled ? 'Continue to Ops' : 'Turn on two-step sign-in'"
          :loading="working"
          :disabled="!enabled && !setup"
        />
      </form>
    </section>
  </main>
</template>
