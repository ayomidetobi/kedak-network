<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Form, FormField, type FormSubmitEvent } from '@primevue/forms'
import { zodResolver } from '@primevue/forms/resolvers/zod'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import { useToast } from 'primevue/usetoast'
import BarsLoader from '../components/BarsLoader.vue'
import ProfileMock from '../components/ProfileMock.vue'
import * as authApi from '../services/auth'
import { sendSignupAttribution } from '../services/attribution'
import { errorMessage, isPending } from '../services/errors'
import { renderGoogleButton } from '../services/google'
import { useAuthStore } from '../stores/auth'
import { loginSchema, passwordRules, signupSchema } from '../utils/forms'

/** Log in / create account: same layout, fields, rules and messages as the Kedak shop. */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()

const isSignup = computed(() => route.name === 'signup')
const pending = ref<'email' | 'google' | 'demo' | null>(null)
const formError = ref('')
const googleNote = ref('')

const loginResolver = zodResolver(loginSchema)
const signupResolver = zodResolver(signupSchema)
const loginInitial = { email: '', password: '' }
const signupInitial = { fullName: '', email: '', password: '', acceptTerms: false }

// Only follow same-site paths, so ?redirect= can't send people to another website.
const redirectTarget = computed(() => {
  const redirect = route.query.redirect
  return typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
    ? redirect
    : '/app'
})

const switchLink = computed(() => ({
  name: isSignup.value ? 'login' : 'signup',
  query: route.query.redirect ? { redirect: route.query.redirect } : {},
}))

const benefits = [
  {
    icon: 'pi pi-id-card',
    title: 'Your profile, your brand',
    text: 'Photo, links, gallery and videos on one page.',
  },
  {
    icon: 'pi pi-users',
    title: 'Every lead in one list',
    text: 'Tag, note and follow up with the people you meet.',
  },
  {
    icon: 'pi pi-qrcode',
    title: 'Share it anywhere',
    text: 'Kedak card, QR code, wallet and email signature.',
  },
]

async function run(
  kind: 'email' | 'google' | 'demo',
  action: () => Promise<void>,
  welcome: string,
) {
  if (pending.value) return
  pending.value = kind
  formError.value = ''
  try {
    await action()
    toast.add({ severity: 'success', summary: welcome, life: 2400 })
    await router.replace(redirectTarget.value)
  } catch (error) {
    formError.value = errorMessage(error, 'That didn’t work. Please try again.')
  } finally {
    pending.value = null
  }
}

function submitLogin(event: FormSubmitEvent) {
  if (!event.valid) return
  const values = loginSchema.parse(event.values)
  void run('email', () => auth.logIn(values), `Welcome back`)
}

function submitSignup(event: FormSubmitEvent) {
  if (!event.valid) return
  const values = signupSchema.parse(event.values)
  void run(
    'email',
    async () => {
      await auth.signUp({ name: values.fullName, email: values.email, password: values.password })
      void sendSignupAttribution() // first-touch UTM/referrer, once (analytics only)
    },
    'Your account is ready',
  )
}

function tryDemo() {
  void run('demo', () => auth.logInDemo(), 'Welcome to the demo workspace')
}

// Google's official button (services/google.ts) opens Google's sign-in popup. Until it renders,
// or when Google sign-in isn't configured, our styled button stands in for it (as in the shop).
const googleSlot = ref<HTMLElement | null>(null)
const googleReady = ref(false)
const googleUnavailable = ref<unknown>(null)

function signInWithGoogle(idToken: string) {
  void run(
    'google',
    async () => {
      await auth.logInWithGoogle(idToken)
      // New Google accounts get their first touch; the API ignores existing accounts.
      void sendSignupAttribution()
    },
    'Signed in with Google',
  )
}

async function mountGoogleButton() {
  await nextTick()
  if (!googleSlot.value) return
  try {
    await renderGoogleButton(
      googleSlot.value,
      signInWithGoogle,
      isSignup.value ? 'signup_with' : 'continue_with',
    )
    googleReady.value = true
    googleUnavailable.value = null
  } catch (error) {
    googleReady.value = false
    googleUnavailable.value = error
  }
}

onMounted(mountGoogleButton)
watch(isSignup, mountGoogleButton)

/** The stand-in button: explains why Google's own button isn't there. */
function continueWithGoogle() {
  if (pending.value) return
  googleNote.value = ''
  const error = googleUnavailable.value
  if (isPending(error)) googleNote.value = error.message
  else if (error) formError.value = errorMessage(error)
  else formError.value = 'Google sign-in is still loading. Try again in a moment.'
}

function passwordValue(value: unknown) {
  return typeof value === 'string' ? value : ''
}
</script>

<template>
  <main class="journey-main auth-main">
    <div class="auth-layout">
      <section class="info-card auth-card" aria-labelledby="auth-title">
        <p class="eyebrow">{{ isSignup ? 'CREATE ACCOUNT' : 'WELCOME BACK' }}</p>
        <h1 id="auth-title" class="auth-title">
          {{ isSignup ? 'Create your profile.' : 'Log in to Kedak Connect.' }}
        </h1>
        <p class="auth-intro">
          {{
            isSignup
              ? 'Set up your digital business profile and start collecting connections.'
              : 'Manage your profile, contacts, leads and team.'
          }}
        </p>

        <div
          v-show="googleReady && pending !== 'google'"
          ref="googleSlot"
          class="auth-google-slot"
        ></div>
        <button
          v-if="!googleReady || pending === 'google'"
          type="button"
          class="auth-google-button"
          :disabled="pending !== null"
          :aria-busy="pending === 'google'"
          :class="{ 'is-loading': pending === 'google' }"
          @click="continueWithGoogle"
        >
          <BarsLoader v-if="pending === 'google'" label="Signing in with Google" />
          <svg v-else width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>
        <p v-if="googleNote" class="settings-note connect-auth-note" role="status">
          <i class="pi pi-hourglass" aria-hidden="true"></i><span>{{ googleNote }}</span>
        </p>

        <div class="auth-divider"><span>or use your email</span></div>

        <p v-if="formError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
          <span>{{ formError }}</span>
        </p>

        <Form
          v-if="isSignup"
          key="signup"
          class="auth-form"
          :initial-values="signupInitial"
          :resolver="signupResolver"
          @submit="submitSignup"
        >
          <FormField v-slot="$field" name="fullName">
            <FloatLabel class="auth-float-label" variant="in">
              <InputText
                id="signup-name"
                v-bind="$field.props"
                autocomplete="name"
                :invalid="$field.invalid"
              />
              <label for="signup-name">Full name</label>
            </FloatLabel>
            <small v-if="$field.invalid" class="auth-field-error" role="alert">{{
              $field.error?.message
            }}</small>
          </FormField>
          <FormField v-slot="$field" name="email">
            <FloatLabel class="auth-float-label" variant="in">
              <InputText
                id="signup-email"
                v-bind="$field.props"
                type="email"
                autocomplete="email"
                :invalid="$field.invalid"
              />
              <label for="signup-email">Email address</label>
            </FloatLabel>
            <small v-if="$field.invalid" class="auth-field-error" role="alert">{{
              $field.error?.message
            }}</small>
          </FormField>
          <FormField v-slot="$field" name="password">
            <FloatLabel class="auth-float-label" variant="in">
              <Password
                v-bind="$field.props"
                input-id="signup-password"
                :feedback="false"
                toggle-mask
                :invalid="$field.invalid"
                :input-props="{
                  autocomplete: 'new-password',
                  'aria-describedby': 'signup-password-rules',
                }"
              />
              <label for="signup-password">Create a password</label>
            </FloatLabel>
            <ul id="signup-password-rules" class="auth-password-rules">
              <li
                v-for="rule in passwordRules"
                :key="rule.id"
                :class="{ 'is-met': rule.test(passwordValue($field.value)) }"
              >
                <i
                  :class="
                    rule.test(passwordValue($field.value)) ? 'pi pi-check-circle' : 'pi pi-circle'
                  "
                  aria-hidden="true"
                ></i>
                {{ rule.label }}
              </li>
            </ul>
          </FormField>
          <FormField v-slot="$field" name="acceptTerms">
            <label class="checkbox-row auth-terms" for="signup-terms">
              <Checkbox v-bind="$field.props" input-id="signup-terms" :binary="true" />
              <span
                >I agree to Kedak’s
                <RouterLink :to="{ name: 'legal', params: { page: 'terms' } }" target="_blank"
                  >terms of service</RouterLink
                >
                and
                <RouterLink :to="{ name: 'legal', params: { page: 'privacy' } }" target="_blank"
                  >privacy policy</RouterLink
                >.</span
              >
            </label>
            <small v-if="$field.invalid" class="auth-field-error" role="alert">{{
              $field.error?.message
            }}</small>
          </FormField>
          <Button
            type="submit"
            class="kedak-action auth-submit"
            label="Create account"
            :loading="pending === 'email'"
            :disabled="pending !== null"
          />
        </Form>

        <Form
          v-else
          key="login"
          class="auth-form"
          :initial-values="loginInitial"
          :resolver="loginResolver"
          @submit="submitLogin"
        >
          <FormField v-slot="$field" name="email">
            <FloatLabel class="auth-float-label" variant="in">
              <InputText
                id="login-email"
                v-bind="$field.props"
                type="email"
                autocomplete="email"
                :invalid="$field.invalid"
              />
              <label for="login-email">Email address</label>
            </FloatLabel>
            <small v-if="$field.invalid" class="auth-field-error" role="alert">{{
              $field.error?.message
            }}</small>
          </FormField>
          <FormField v-slot="$field" name="password">
            <FloatLabel class="auth-float-label" variant="in">
              <Password
                v-bind="$field.props"
                input-id="login-password"
                :feedback="false"
                toggle-mask
                :invalid="$field.invalid"
                :input-props="{ autocomplete: 'current-password' }"
              />
              <label for="login-password">Password</label>
            </FloatLabel>
            <small v-if="$field.invalid" class="auth-field-error" role="alert">{{
              $field.error?.message
            }}</small>
          </FormField>
          <p class="auth-forgot">
            <RouterLink :to="{ name: 'forgot-password' }">Forgot your password?</RouterLink>
          </p>
          <Button
            type="submit"
            class="kedak-action auth-submit"
            label="Log in"
            :loading="pending === 'email'"
            :disabled="pending !== null"
          />
        </Form>

        <p class="auth-switch">
          {{ isSignup ? 'Already have an account?' : 'New to Kedak Connect?' }}
          <RouterLink :to="switchLink">{{ isSignup ? 'Log in' : 'Create an account' }}</RouterLink>
        </p>

        <div v-if="authApi.demoLoginEnabled" class="connect-demo">
          <p>
            <strong>Just looking?</strong>
            <small>Explore a workspace filled with sample contacts, leads and a team.</small>
          </p>
          <Button
            type="button"
            class="kedak-outline-action"
            severity="secondary"
            outlined
            icon="pi pi-play"
            label="Try the demo"
            :loading="pending === 'demo'"
            :disabled="pending !== null"
            @click="tryDemo"
          />
        </div>
      </section>

      <aside class="auth-aside connect-auth-aside" aria-labelledby="auth-aside-title">
        <div class="connect-auth-art" aria-hidden="true">
          <div class="auth-aside-glow"></div>
          <ProfileMock compact />
        </div>
        <div class="auth-aside-copy">
          <h2 id="auth-aside-title" class="auth-aside-title">Networking made memorable.</h2>
          <p class="auth-aside-intro">One profile for every card, QR code and introduction.</p>
        </div>
        <ul class="auth-benefits">
          <li v-for="benefit in benefits" :key="benefit.title">
            <span class="icon-tile icon-tile--small" aria-hidden="true"
              ><i :class="benefit.icon"></i
            ></span>
            <span>
              <strong>{{ benefit.title }}</strong>
              <small>{{ benefit.text }}</small>
            </span>
          </li>
        </ul>
        <p class="auth-security">
          <i class="pi pi-lock" aria-hidden="true"></i>
          <span>Use the same email as your Kedak shop account to keep everything together.</span>
        </p>
      </aside>
    </div>
  </main>
</template>
