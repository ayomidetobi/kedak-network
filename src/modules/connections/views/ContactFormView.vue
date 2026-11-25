<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import BarsLoader from '../../../components/BarsLoader.vue'
import { useContact, useCreateContact, useTags, useUpdateContact } from '../../../queries/contacts'
import { errorMessage } from '../../../services/errors'
import type { ContactInput } from '../../../types/network'
import ContactForm from '../components/ContactForm.vue'

/** Add a contact (contacts/new) or edit one (contacts/:id/edit). */
const route = useRoute()
const router = useRouter()
const toast = useToast()

const id = computed(() => (route.name === 'contact-edit' ? String(route.params.id) : null))
const editing = computed(() => Boolean(id.value))
const contact = useContact(id)
const tags = useTags()
const create = useCreateContact()
const update = useUpdateContact()
const error = ref<unknown>(null)
const saving = computed(() => create.isPending.value || update.isPending.value)

async function save(input: ContactInput) {
  error.value = null
  try {
    const saved = id.value
      ? await update.mutateAsync({ id: id.value, patch: input })
      : await create.mutateAsync({ ...input, source: 'manual' })
    toast.add({
      severity: 'success',
      summary: id.value ? 'Contact saved' : 'Contact added',
      life: 2400,
    })
    await router.push({ name: 'contact', params: { id: saved.id } })
  } catch (problem) {
    error.value = problem
  }
}

function cancel() {
  if (id.value) void router.push({ name: 'contact', params: { id: id.value } })
  else void router.push({ name: 'contacts' })
}
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <TextLink
      :to="id ? { name: 'contact', params: { id } } : { name: 'contacts' }"
      direction="back"
      class="conn-back"
    >
      {{ id ? 'Back to contact' : 'All contacts' }}
    </TextLink>
    <PageHeader
      :eyebrow="editing ? 'KEDAK CONNECT / CONTACTS / EDIT' : 'KEDAK CONNECT / CONTACTS / NEW'"
      :title="editing ? 'Edit contact.' : 'Add contact.'"
      :intro="
        editing
          ? 'Update their details, tags and favourite status.'
          : 'Save someone you met. Only you can see your contacts.'
      "
    />

    <NoticePanel
      v-if="editing && contact.error.value"
      title="This contact couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(contact.error.value) }}
      <template #actions><TextLink :to="{ name: 'contacts' }">All contacts</TextLink></template>
    </NoticePanel>
    <div v-else-if="editing && contact.isPending.value" class="conn-page-loading">
      <BarsLoader size="large" label="Loading contact" />
    </div>
    <ContactForm
      v-else
      :contact="contact.data.value ?? null"
      :tags="tags.data.value ?? []"
      :tags-loading="tags.isPending.value"
      :saving="saving"
      :error="error"
      :submit-label="editing ? 'Save changes' : 'Add contact'"
      @submit="save"
      @cancel="cancel"
    />
  </main>
</template>
