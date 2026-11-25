<script setup lang="ts">
import { ref } from 'vue'
import { Form, FormField, type FormSubmitEvent } from '@primevue/forms'
import { zodResolver } from '@primevue/forms/resolvers/zod'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import TextLink from '../components/TextLink.vue'
import { requestPasswordReset } from '../services/auth'
import { errorMessage } from '../services/errors'
import { emailSchema } from '../utils/forms'

/**
 * Password reset, step 1: POST /auth/password/reset. The answer is the same whether or not the
 * account exists; the email links to /reset-password on this site (ResetPasswordView).
 */
const resolver = zodResolver(emailSchema)
const pending = ref(false)
const sentTo = ref('')
const formError = ref('')

async function submit(event: FormSubmitEvent) {
  if (!event.valid || pending.value) return
  pending.value = true
  formError.value = ''
  const { email } = emailSchema.parse(event.values)
  try {
    await requestPasswordReset(email)
    sentTo.value = email
  } catch (error) {
    formError.value = errorMessage(error, 'We couldn’t send the email. Please try again.')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="journey-main auth-main">
    <section class="info-card auth-card connect-narrow-card" aria-labelledby="forgot-title">
      <p class="eyebrow">ACCOUNT</p>
      <h1 id="forgot-title" class="auth-title">Reset your password.</h1>
      <template v-if="sentTo">
        <p class="auth-intro" role="status">
          If an account exists for <strong>{{ sentTo }}</strong>, we’ve emailed a link to choose a
          new password. It may take a few minutes to arrive.
        </p>
      </template>
      <template v-else>
        <p class="auth-intro">
          Enter your email and we’ll send you a link to choose a new password.
        </p>
        <p v-if="formError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
        </p>
        <Form
          class="auth-form"
          :initial-values="{ email: '' }"
          :resolver="resolver"
          @submit="submit"
        >
          <FormField v-slot="$field" name="email">
            <FloatLabel class="auth-float-label" variant="in">
              <InputText
                id="forgot-email"
                v-bind="$field.props"
                type="email"
                autocomplete="email"
                :invalid="$field.invalid"
              />
              <label for="forgot-email">Email address</label>
            </FloatLabel>
            <small v-if="$field.invalid" class="auth-field-error" role="alert">{{
              $field.error?.message
            }}</small>
          </FormField>
          <Button
            type="submit"
            class="kedak-action auth-submit"
            label="Send reset link"
            :loading="pending"
          />
        </Form>
      </template>
      <p class="auth-switch">
        <TextLink :to="{ name: 'login' }" direction="back">Back to log in</TextLink>
      </p>
    </section>
  </main>
</template>
