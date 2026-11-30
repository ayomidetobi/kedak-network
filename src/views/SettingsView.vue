<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../components/ActionButton.vue'
import PageHeader from '../components/PageHeader.vue'
import ShopOrdersCard from '../modules/shop/components/ShopOrdersCard.vue'
import { useTheme, type ThemePreference } from '../composables/useTheme'
import { DELETE_WORD, deleteAccount, exportAccountData } from '../services/account'
import { errorMessage, fieldError } from '../services/errors'
import { problemFrom } from '../services/http'
import { useAuthStore } from '../stores/auth'
import { downloadFile } from '../utils/clipboard'

/** Account settings: name, appearance, your data (download, delete) and sign out. */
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

// --- Your data (GDPR access and erasure) ---------------------------------------------------------
const exporting = ref(false)
const exportError = ref('')
async function downloadData() {
  exporting.value = true
  exportError.value = ''
  try {
    const blob = await exportAccountData()
    const date = new Date().toISOString().slice(0, 10)
    downloadFile(`kedak-connect-data-${date}.json`, blob)
  } catch (error) {
    exportError.value = errorMessage(error, 'Your data couldn’t be downloaded. Please try again.')
  } finally {
    exporting.value = false
  }
}

const canDelete = computed(() => !auth.isStaff)
const deleteOpen = ref(false)
const deleteForm = reactive({ confirm: '', password: '' })
const deleteError = ref<unknown>(null)
const deleting = ref(false)
/** Google accounts usually have no password; ask for one when the API says it's needed. */
const needsPassword = computed(
  () => auth.account?.provider !== 'google' || Boolean(fieldError(deleteError.value, 'password')),
)
const deleteMessage = computed(() => {
  const error = deleteError.value
  if (!error || fieldError(error, 'confirm') || fieldError(error, 'password')) return ''
  return errorMessage(error, 'Your account couldn’t be deleted. Please try again.')
})

function openDelete() {
  deleteForm.confirm = ''
  deleteForm.password = ''
  deleteError.value = null
  deleteOpen.value = true
}

async function submitDelete() {
  deleteError.value = null
  deleting.value = true
  try {
    const result = await deleteAccount({ ...deleteForm })
    auth.forgetDeletedAccount()
    toast.add({
      severity: 'success',
      summary: 'Your account is deleted',
      detail:
        result.deleted === 'connect'
          ? 'Your Kedak Connect data is gone. Your Kedak shop login stays because of your orders.'
          : 'Your profiles, contacts and files are gone.',
      life: 6000,
    })
    await router.push({ name: 'landing' })
  } catch (error) {
    deleteError.value = error
    if (problemFrom(error)?.status === 401) {
      auth.forgetDeletedAccount()
      await router.push('/login')
    }
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SETTINGS"
      title="Settings."
      intro="Your account, how the app looks, your shop orders and your data."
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

      <ShopOrdersCard v-if="!auth.isDemo" />

      <section
        v-if="!auth.isDemo"
        class="info-card ops-panel settings-data"
        aria-labelledby="settings-data"
      >
        <h2 id="settings-data">Your data</h2>

        <div class="settings-data-block">
          <h3>Download your data</h3>
          <p>
            A copy of everything Kedak Connect holds about you: your account, profiles, contacts,
            tags and notes, cards, plan and profile visit statistics, as a JSON file.
          </p>
          <Button
            class="kedak-outline-action"
            severity="secondary"
            outlined
            icon="pi pi-download"
            label="Download my data"
            :loading="exporting"
            @click="downloadData"
          />
          <p v-if="exportError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span>{{ exportError }}</span>
          </p>
        </div>

        <div class="settings-data-block">
          <h3>Delete your account</h3>
          <p v-if="!canDelete" class="settings-note">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <span>Staff accounts can’t be deleted here. Ask another administrator.</span>
          </p>
          <template v-else>
            <p>
              Your profiles, contacts, statistics and uploaded files are deleted straight away. This
              can’t be undone, so download your data first if you want to keep it.
            </p>
            <ul class="settings-data-list">
              <li>Your Kedak cards stop opening your profile and can be registered again.</li>
              <li>A paid plan is cancelled, with no further charges.</li>
              <li>In a company team, the contacts you collected stay with the team.</li>
              <li>Kedak shop orders are kept, as the law requires.</li>
            </ul>
            <ActionButton
              v-if="!deleteOpen"
              kind="delete"
              type="button"
              label="Delete my account"
              @click="openDelete"
            />
            <form v-else class="settings-delete-form" novalidate @submit.prevent="submitDelete">
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="delete-confirm"
                    v-model="deleteForm.confirm"
                    autocomplete="off"
                    :invalid="Boolean(fieldError(deleteError, 'confirm'))"
                  />
                  <label for="delete-confirm">Type {{ DELETE_WORD }} to confirm</label>
                </FloatLabel>
                <small v-if="fieldError(deleteError, 'confirm')" class="ops-field-error">{{
                  fieldError(deleteError, 'confirm')
                }}</small>
              </div>
              <div v-if="needsPassword" class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="delete-password"
                    v-model="deleteForm.password"
                    type="password"
                    autocomplete="current-password"
                    :invalid="Boolean(fieldError(deleteError, 'password'))"
                  />
                  <label for="delete-password">Your password</label>
                </FloatLabel>
                <small v-if="fieldError(deleteError, 'password')" class="ops-field-error">{{
                  fieldError(deleteError, 'password')
                }}</small>
              </div>
              <p v-if="deleteMessage" class="upload-error" role="alert">
                <i class="pi pi-exclamation-circle" aria-hidden="true"></i
                ><span>{{ deleteMessage }}</span>
              </p>
              <div class="ops-form-actions">
                <ActionButton
                  kind="delete"
                  type="submit"
                  label="Delete my account permanently"
                  :loading="deleting"
                  :disabled="deleteForm.confirm.trim() !== DELETE_WORD"
                />
                <ActionButton
                  kind="cancel"
                  type="button"
                  :disabled="deleting"
                  @click="deleteOpen = false"
                />
              </div>
            </form>
          </template>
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
