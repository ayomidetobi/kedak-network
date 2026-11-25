<script setup lang="ts">
import { ref } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useCreateTag, useDeleteTag, useTagCounts, useUpdateTag } from '../../../queries/contacts'
import type { TagWithCount } from '../../../services/contacts'
import { errorMessage, fieldError } from '../../../services/errors'
import type { TagColour } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import TagChip from '../components/TagChip.vue'
import TagColourPicker from '../components/TagColourPicker.vue'

/** Tags: create, rename / recolour, delete, and jump to the contacts with a tag. */
const toast = useToast()
const tags = useTagCounts()
const createTag = useCreateTag()
const updateTag = useUpdateTag()
const deleteTag = useDeleteTag()

const newName = ref('')
const newColour = ref<TagColour>('copper')
const createError = ref<unknown>(null)

async function create() {
  createError.value = null
  try {
    const tag = await createTag.mutateAsync({ name: newName.value, colour: newColour.value })
    toast.add({ severity: 'success', summary: `Tag “${tag.name}” created`, life: 2400 })
    newName.value = ''
  } catch (error) {
    createError.value = error
  }
}

const editingId = ref<string | null>(null)
const editName = ref('')
const editColour = ref<TagColour>('copper')
const editError = ref<unknown>(null)

function startEdit(tag: TagWithCount) {
  editingId.value = tag.id
  editName.value = tag.name
  editColour.value = tag.colour
  editError.value = null
}

async function saveEdit() {
  if (!editingId.value) return
  editError.value = null
  try {
    await updateTag.mutateAsync({
      id: editingId.value,
      name: editName.value,
      colour: editColour.value,
    })
    toast.add({ severity: 'success', summary: 'Tag saved', life: 2400 })
    editingId.value = null
  } catch (error) {
    editError.value = error
  }
}

const deletingId = ref<string | null>(null)
async function remove(tag: TagWithCount) {
  const used = tag.contactCount
    ? ` It’s removed from ${tag.contactCount} contact${tag.contactCount === 1 ? '' : 's'}; the contacts themselves stay.`
    : ''
  if (!confirmAction(`Delete the tag “${tag.name}”?${used}`)) return
  deletingId.value = tag.id
  try {
    await deleteTag.mutateAsync(tag.id)
    toast.add({ severity: 'success', summary: `Tag “${tag.name}” deleted`, life: 2400 })
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Couldn’t delete the tag',
      detail: errorMessage(error),
      life: 4000,
    })
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <PageHeader
      eyebrow="KEDAK CONNECT / TAGS"
      title="Tags."
      intro="Group contacts by client, event or next step. Private notes live on each contact."
    />

    <NoticePanel
      v-if="tags.error.value"
      title="Your tags couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(tags.error.value) }}
    </NoticePanel>

    <div class="order-layout">
      <div class="order-primary">
        <section class="info-card ops-panel" aria-labelledby="tags-list-title">
          <h2 id="tags-list-title">Your tags</h2>
          <div class="conn-tag-table-head" aria-hidden="true">
            <span>Tag</span>
            <span>Contacts</span>
            <span></span>
          </div>
          <ul class="conn-tag-rows">
            <SkeletonRows v-if="tags.isPending.value" :rows="4" label="Loading tags">
              <li class="conn-tag-row">
                <TagChip loading size="medium" />
                <span class="conn-tag-count"><SkeletonText width="5rem" /></span>
                <span></span>
              </li>
            </SkeletonRows>
            <template v-else>
              <li
                v-for="tag in tags.data.value ?? []"
                :key="tag.id"
                class="conn-tag-row"
                :class="{ 'is-editing': editingId === tag.id }"
              >
                <template v-if="editingId === tag.id">
                  <form class="conn-tag-edit" novalidate @submit.prevent="saveEdit">
                    <div class="people-field">
                      <FloatLabel class="checkout-float-label" variant="in">
                        <InputText
                          :id="`tag-edit-${tag.id}`"
                          v-model="editName"
                          maxlength="24"
                          :invalid="Boolean(fieldError(editError, 'name'))"
                        />
                        <label :for="`tag-edit-${tag.id}`">Tag name</label>
                      </FloatLabel>
                      <small
                        v-if="fieldError(editError, 'name')"
                        class="ops-field-error"
                        role="alert"
                        >{{ fieldError(editError, 'name') }}</small
                      >
                    </div>
                    <TagColourPicker v-model="editColour" label="Tag colour" />
                    <p
                      v-if="editError && !fieldError(editError, 'name')"
                      class="upload-error"
                      role="alert"
                    >
                      <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
                      {{ errorMessage(editError) }}
                    </p>
                    <div class="conn-row-actions">
                      <ActionButton kind="save" compact :loading="updateTag.isPending.value" />
                      <ActionButton kind="cancel" compact @click="editingId = null" />
                    </div>
                  </form>
                </template>
                <template v-else>
                  <TagChip
                    as="router-link"
                    :to="{ name: 'contacts', query: { tag: tag.id } }"
                    :name="tag.name"
                    :colour="tag.colour"
                    size="medium"
                  />
                  <RouterLink
                    :to="{ name: 'contacts', query: { tag: tag.id } }"
                    class="conn-tag-count"
                  >
                    {{ tag.contactCount }} contact{{ tag.contactCount === 1 ? '' : 's' }}
                  </RouterLink>
                  <span class="conn-row-actions">
                    <ActionButton
                      kind="edit"
                      compact
                      :aria-label="`Edit tag ${tag.name}`"
                      @click="startEdit(tag)"
                    />
                    <ActionButton
                      kind="delete"
                      compact
                      class="person-danger-soft"
                      :aria-label="`Delete tag ${tag.name}`"
                      :loading="deletingId === tag.id"
                      @click="remove(tag)"
                    />
                  </span>
                </template>
              </li>
            </template>
          </ul>
          <EmptyState
            v-if="!tags.isPending.value && !(tags.data.value ?? []).length && !tags.error.value"
            icon="pi pi-tags"
            title="No tags yet"
            text="Create your first tag on the right, then add it to contacts from the list or a contact’s page."
          />
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="tag-new-title">
          <h2 id="tag-new-title">New tag</h2>
          <form class="conn-stack-form" novalidate @submit.prevent="create">
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="tag-new-name"
                  v-model="newName"
                  maxlength="24"
                  :invalid="Boolean(fieldError(createError, 'name'))"
                />
                <label for="tag-new-name">Tag name</label>
              </FloatLabel>
              <small v-if="fieldError(createError, 'name')" class="ops-field-error" role="alert">{{
                fieldError(createError, 'name')
              }}</small>
            </div>
            <div class="people-field">
              <span id="tag-new-colour" class="people-label">Colour</span>
              <TagColourPicker v-model="newColour" label="New tag colour" />
            </div>
            <p class="conn-preview-line">
              <span class="conn-muted">Preview</span>
              <TagChip :name="newName.trim() || 'Tag name'" :colour="newColour" size="medium" />
            </p>
            <p
              v-if="createError && !fieldError(createError, 'name')"
              class="upload-error"
              role="alert"
            >
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
              {{ errorMessage(createError) }}
            </p>
            <Button
              type="submit"
              class="kedak-action"
              icon="pi pi-plus"
              label="Create tag"
              :loading="createTag.isPending.value"
            />
          </form>
        </section>

        <section class="info-card ops-panel" aria-labelledby="tag-notes-title">
          <h2 id="tag-notes-title">Tags and notes</h2>
          <p class="conn-panel-copy">
            Tags are shared labels you can filter by. Notes are private, free-text memos on one
            contact: open a contact to add them. Neither is ever shown on your public profile.
          </p>
        </section>
      </aside>
    </div>
  </main>
</template>
