<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import Password from 'primevue/password'
import { useToast } from 'primevue/usetoast'
import TextLink from '../components/TextLink.vue'
import { confirmPasswordReset } from '../services/auth'
import { errorMessage } from '../services/errors'
import { passwordRules } from '../utils/forms'

/**
 * Password reset, step 2: /reset-password?uid=…&token=… is the link from the reset email (the API
 * links here when the request came from this site). POST /auth/password/reset/confirm.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()

const uid = computed(() => (typeof route.query.uid === 'string' ? route.query.uid : ''))
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const hasLink = computed(() => Boolean(uid.value && token.value))

const password = ref('')
const pending = ref(false)
const formError = ref('')
const passwordValid = computed(() => passwordRules.every((rule) => rule.test(password.value)))

async function submit() {
  formError.value = ''
  if (!passwordValid.value) {
    formError.value = 'Use at least 8 characters, including a letter and a number.'
    return
  }
  pending.value = true
  try {
    await confirmPasswordReset({ uid: uid.value, token: token.value, newPassword: password.value })
    toast.add({
      severity: 'success',
      summary: 'Password updated',
      detail: 'Log in with your new password.',
      life: 3500,
    })
    await router.replace({ name: 'login' })
  } catch (error) {
    formError.value = errorMessage(error, 'Your password couldn’t be reset.')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="journey-main auth-main">
    <section class="info-card auth-card connect-narrow-card" aria-labelledby="reset-title">
      <p class="eyebrow">ACCOUNT</p>
      <h1 id="reset-title" class="auth-title">Choose a new password.</h1>
      <template v-if="hasLink">
        <p class="auth-intro">Pick something you haven’t used here before.</p>
        <p v-if="formError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
        </p>
        <form class="auth-form" novalidate @submit.prevent="submit">
          <FloatLabel class="auth-float-label" variant="in">
            <Password
              v-model="password"
              input-id="reset-password"
              :feedback="false"
              toggle-mask
              :invalid="Boolean(password) && !passwordValid"
              :input-props="{
                autocomplete: 'new-password',
                'aria-describedby': 'reset-password-rules',
              }"
            />
            <label for="reset-password">New password</label>
          </FloatLabel>
          <ul id="reset-password-rules" class="auth-password-rules">
            <li
              v-for="rule in passwordRules"
              :key="rule.id"
              :class="{ 'is-met': rule.test(password) }"
            >
              <i
                :class="rule.test(password) ? 'pi pi-check-circle' : 'pi pi-circle'"
                aria-hidden="true"
              ></i>
              {{ rule.label }}
            </li>
          </ul>
          <Button
            type="submit"
            class="kedak-action auth-submit"
            label="Update password"
            :loading="pending"
          />
        </form>
      </template>
      <template v-else>
        <p class="auth-intro">This reset link is incomplete. Request a new one.</p>
        <Button
          class="kedak-action auth-submit"
          label="Request a new link"
          @click="router.replace({ name: 'forgot-password' })"
        />
      </template>
      <p class="auth-switch">
        <TextLink :to="{ name: 'login' }" direction="back">Back to log in</TextLink>
      </p>
    </section>
  </main>
</template>
