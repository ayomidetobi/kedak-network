<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import { useCreateTeam } from '../../../queries/team'
import { errorMessage, fieldError } from '../../../services/errors'

/** Empty state for accounts without a team: what a team gives you, and the create form. */
const toast = useToast()
const create = useCreateTeam()
const name = ref('')
const localError = ref('')

const nameError = computed(() => localError.value || fieldError(create.error.value, 'name'))
const formError = computed(() =>
  create.error.value && !nameError.value ? errorMessage(create.error.value) : '',
)

const benefits = [
  {
    icon: 'pi pi-user-plus',
    title: 'Invite your colleagues',
    text: 'Everyone gets their own Kedak profile and card.',
  },
  {
    icon: 'pi pi-shield',
    title: 'Roles and permissions',
    text: 'Decide who manages members, cards and contacts.',
  },
  {
    icon: 'pi pi-address-book',
    title: 'One contact book',
    text: 'Leads collected at events stay with the company.',
  },
  {
    icon: 'pi pi-chart-line',
    title: 'Team analytics',
    text: 'See who is networking and what it brings in.',
  },
]

async function submit() {
  localError.value = name.value.trim().length < 2 ? 'Enter at least 2 characters.' : ''
  if (localError.value) return
  const team = await create.mutateAsync({ name: name.value }).catch(() => null)
  if (team)
    toast.add({
      severity: 'success',
      summary: `${team.name} is ready`,
      detail: 'You’re its owner.',
      life: 2400,
    })
}
</script>

<template>
  <section class="info-card ops-panel team-create" aria-labelledby="team-create-title">
    <div class="team-create-intro">
      <span class="icon-tile" aria-hidden="true"><i class="pi pi-briefcase"></i></span>
      <h2 id="team-create-title">Create your team</h2>
      <p class="intro-copy">
        Bring your sales, events and leadership teams together. You’ll be the owner, and you can
        invite people straight away.
      </p>
      <ul class="team-create-benefits">
        <li v-for="benefit in benefits" :key="benefit.title">
          <i :class="benefit.icon" aria-hidden="true"></i>
          <span>
            <strong>{{ benefit.title }}</strong>
            <small>{{ benefit.text }}</small>
          </span>
        </li>
      </ul>
    </div>
    <form class="team-create-form" novalidate @submit.prevent="submit">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            id="team-create-name"
            v-model="name"
            autocomplete="organization"
            :invalid="Boolean(nameError)"
          />
          <label for="team-create-name">Team or company name</label>
        </FloatLabel>
        <small v-if="nameError" class="ops-field-error" role="alert">{{ nameError }}</small>
      </div>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ formError }}
      </p>
      <Button
        type="submit"
        class="kedak-action"
        icon="pi pi-plus"
        label="Create team"
        :loading="create.isPending.value"
      />
      <p class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Teams start on the Starter plan with 5 seats. You can add a logo later.</span>
      </p>
    </form>
  </section>
</template>
