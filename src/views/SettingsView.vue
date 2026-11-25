<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../components/ActionButton.vue'
import PageHeader from '../components/PageHeader.vue'
import { useTheme, type ThemePreference } from '../composables/useTheme'
import { errorMessage } from '../services/errors'
import { useAuthStore } from '../stores/auth'

/** Account settings: name, appearance and sign out. */
const auth = useAuthStore()
const router = useRouter()
const toast = useToast()
const { preference, setTheme } = useTheme()

const name = ref(auth.account?.name ?? '')
watch(
  () => auth.account?.name,
  (value) => (name.value = value ?? ''),
)
const saving = ref(false)
const nameError = ref('')

async function saveName() {
  if (name.value.trim().length < 2) {
    nameError.value = 'Enter your name.'
    return
  }
  saving.value = true
  nameError.value = ''
  try {
    await auth.updateName(name.value)
    toast.add({ severity: 'success', summary: 'Name saved', life: 2400 })
  } catch (error) {
    nameError.value = errorMessage(error)
  } finally {
    saving.value = false
  }
}

const themes: { value: ThemePreference; label: string; icon: string }[] = [
  { value: 'system', label: 'Match device', icon: 'pi pi-desktop' },
  { value: 'light', label: 'Light', icon: 'pi pi-sun' },
  { value: 'dark', label: 'Dark', icon: 'pi pi-moon' },
]

async function signOut() {
  await auth.signOut()
  await router.push('/login')
}
</script>

<template>
  <main class="journey-main ops-main connect-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SETTINGS"
      title="Settings."
      intro="Your account and how the app looks."
    />

    <div class="connect-stack">
      <section class="info-card ops-panel" aria-labelledby="settings-account">
        <h2 id="settings-account">Account</h2>
        <form class="connect-form-row" novalidate @submit.prevent="saveName">
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="settings-name"
                v-model="name"
                autocomplete="name"
                :invalid="Boolean(nameError)"
              />
              <label for="settings-name">Your name</label>
            </FloatLabel>
            <small v-if="nameError" class="ops-field-error" role="alert">{{ nameError }}</small>
          </div>
          <ActionButton kind="save" :loading="saving" />
        </form>
        <p class="settings-note">
          <i class="pi pi-envelope" aria-hidden="true"></i>
          <span
            >Signed in as <strong>{{ auth.account?.email }}</strong>.</span
          >
        </p>
      </section>

      <section class="info-card ops-panel" aria-labelledby="settings-theme">
        <h2 id="settings-theme">Appearance</h2>
        <div class="ops-tabs connect-theme-tabs" role="radiogroup" aria-label="Theme">
          <button
            v-for="option in themes"
            :key="option.value"
            type="button"
            role="radio"
            class="ops-tab"
            :class="{ 'is-active': preference === option.value }"
            :aria-checked="preference === option.value"
            @click="setTheme(option.value)"
          >
            <i :class="option.icon" aria-hidden="true"></i> {{ option.label }}
          </button>
        </div>
      </section>

      <section class="info-card ops-panel" aria-labelledby="settings-session">
        <h2 id="settings-session">Session</h2>
        <Button
          class="kedak-outline-action"
          severity="secondary"
          outlined
          icon="pi pi-sign-out"
          label="Sign out"
          @click="signOut"
        />
      </section>
    </div>
  </main>
</template>
