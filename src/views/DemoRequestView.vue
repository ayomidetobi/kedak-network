<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import NoticePanel from '../components/NoticePanel.vue'
import TextLink from '../components/TextLink.vue'
import {
  demoSource,
  MESSAGE_MAX,
  requestDemo,
  TEAM_SIZE_OPTIONS,
  validateDemoRequest,
  type DemoRequestInput,
} from '../services/demo'
import { errorMessage, ServiceError } from '../services/errors'

/**
 * /demo: request a read-only demo of Kedak Connect (POST /connect/demo-requests). Kedak staff
 * approve requests in Ops; the approval email holds a one-time link to /demo/:token. Nothing is
 * emailed on submit (cost), so the confirmation is on screen. `?from=` names the page that linked
 * here (sent as `source`); `?ended=1` means the visitor's demo just ended.
 */
const route = useRoute()
const ended = computed(() => route.query.ended === '1')

const form = reactive<DemoRequestInput>({
  name: '',
  email: '',
  company: '',
  teamSize: '',
  message: '',
  source: demoSource(route.query.from),
  website: '',
})
const errors = ref<Record<string, string>>({})
const formError = ref('')
const pending = ref(false)
const sentTo = ref('')

async function submit() {
  if (pending.value) return
  formError.value = ''
  errors.value = validateDemoRequest(form)
  if (Object.keys(errors.value).length) return
  pending.value = true
  try {
    await requestDemo(form)
    sentTo.value = form.email.trim().toLowerCase()
  } catch (error) {
    if (error instanceof ServiceError && Object.keys(error.fields).length) {
      errors.value = { ...error.fields }
    } else {
      formError.value = errorMessage(error, 'Your request couldn’t be sent. Please try again.')
    }
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="mk-page mk-demo-page">
    <header class="mk-page-header is-center">
      <p class="eyebrow">KEDAK CONNECT / DEMO</p>
      <h1 class="mk-page-title">Request a demo.</h1>
      <p class="mk-hero-intro">
        See a full team workspace with sample profiles, contacts, leads, cards and analytics before
        you sign up.
      </p>
    </header>

    <div class="mk-demo-layout">
      <NoticePanel
        v-if="sentTo"
        class="mk-demo-done"
        tone="info"
        icon="pi pi-check-circle"
        title="Thanks, we’ve got your request."
      >
        <p>
          We review every request by hand. Once it’s approved, we’ll email
          <strong>{{ sentTo }}</strong> a one-time sign-in link. The demo is read-only and stays
          open for 7 days from your first visit.
        </p>
        <template #actions>
          <Button
            as="router-link"
            :to="{ name: 'landing' }"
            class="kedak-action"
            label="Back to Kedak Connect"
          />
          <TextLink :to="{ name: 'teams-overview' }">Kedak Connect for teams</TextLink>
        </template>
      </NoticePanel>

      <section v-else class="info-card mk-demo-card" aria-labelledby="demo-form-title">
        <NoticePanel v-if="ended" tone="info" icon="pi pi-clock" title="Your demo has ended.">
          Thanks for looking around. Ask for another demo below, or create your own account.
        </NoticePanel>
        <h2 id="demo-form-title">Tell us about your team</h2>
        <p class="settings-note">
          We reply by email within a working day. Use your work email; we never share it.
        </p>
        <p v-if="formError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
        </p>
        <form class="mk-demo-form" data-demo-allow novalidate @submit.prevent="submit">
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="demo-name"
                v-model="form.name"
                autocomplete="name"
                maxlength="120"
                :invalid="Boolean(errors.name)"
              />
              <label for="demo-name">Full name</label>
            </FloatLabel>
            <small v-if="errors.name" class="ops-field-error" role="alert">{{ errors.name }}</small>
          </div>
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="demo-email"
                v-model="form.email"
                type="email"
                autocomplete="email"
                maxlength="254"
                :invalid="Boolean(errors.email)"
              />
              <label for="demo-email">Work email</label>
            </FloatLabel>
            <small v-if="errors.email" class="ops-field-error" role="alert">{{
              errors.email
            }}</small>
          </div>
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="demo-company"
                v-model="form.company"
                autocomplete="organization"
                maxlength="120"
                :invalid="Boolean(errors.company)"
              />
              <label for="demo-company">Company</label>
            </FloatLabel>
            <small v-if="errors.company" class="ops-field-error" role="alert">{{
              errors.company
            }}</small>
          </div>
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <Select
                v-model="form.teamSize"
                input-id="demo-team-size"
                :options="TEAM_SIZE_OPTIONS"
                option-label="label"
                option-value="value"
                class="kedak-select"
                :invalid="Boolean(errors.teamSize)"
              />
              <label for="demo-team-size">Team size</label>
            </FloatLabel>
            <small v-if="errors.teamSize" class="ops-field-error" role="alert">{{
              errors.teamSize
            }}</small>
          </div>
          <div class="people-field mk-demo-span">
            <FloatLabel class="checkout-float-label" variant="in">
              <Textarea
                id="demo-message"
                v-model="form.message"
                rows="4"
                auto-resize
                :maxlength="MESSAGE_MAX"
                :invalid="Boolean(errors.message)"
              />
              <label for="demo-message">What would you like to see? (optional)</label>
            </FloatLabel>
            <small class="settings-note mk-demo-count" aria-live="polite"
              >{{ form.message.length }} / {{ MESSAGE_MAX }}</small
            >
            <small v-if="errors.message" class="ops-field-error" role="alert">{{
              errors.message
            }}</small>
          </div>
          <!-- Honeypot: people never see or fill it; the API quietly drops requests that do. -->
          <div class="mk-demo-honeypot" aria-hidden="true">
            <label for="demo-website">Website</label>
            <input
              id="demo-website"
              v-model="form.website"
              name="website"
              type="text"
              tabindex="-1"
              autocomplete="off"
            />
          </div>
          <div class="mk-demo-actions mk-demo-span">
            <Button type="submit" class="kedak-action" label="Request a demo" :loading="pending" />
            <TextLink :to="{ name: 'signup' }">Or create a free account</TextLink>
          </div>
        </form>
      </section>

      <aside class="mk-demo-aside" aria-labelledby="demo-includes-title">
        <h2 id="demo-includes-title">What the demo includes</h2>
        <ul>
          <li>
            <i class="pi pi-users" aria-hidden="true"></i>A sample team on the Team plan, with
            members, roles and branded profiles
          </li>
          <li>
            <i class="pi pi-inbox" aria-hidden="true"></i>Contacts, leads and team analytics with
            realistic sample data
          </li>
          <li>
            <i class="pi pi-credit-card" aria-hidden="true"></i>Kedak NFC cards and how they’re
            assigned
          </li>
          <li>
            <i class="pi pi-lock" aria-hidden="true"></i>Read-only: look everywhere, nothing you do
            is saved
          </li>
          <li>
            <i class="pi pi-clock" aria-hidden="true"></i>Open for 7 days from your first sign-in
          </li>
        </ul>
      </aside>
    </div>
  </main>
</template>
