<script setup lang="ts">
import { computed } from 'vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { CONTACT_SOURCES } from '../../../services/contacts'
import type { Contact, Tag } from '../../../types/network'
import { formatDate } from '../../../utils/format'
import TagChip from './TagChip.vue'

/**
 * One contact in the list: selection checkbox, then a link with avatar, name, title · company,
 * tags, source and date. A table row on wide screens, a card on phones. `loading` renders the
 * same markup with placeholders.
 */
const props = withDefaults(
  defineProps<{
    contact?: Contact | null
    tags?: Map<string, Tag>
    selected?: boolean
    loading?: boolean
  }>(),
  { contact: null, tags: () => new Map(), selected: false, loading: false },
)
defineEmits<{ toggle: [] }>()

const source = computed(() => CONTACT_SOURCES.find((item) => item.value === props.contact?.source))
const subtitle = computed(() =>
  props.contact ? [props.contact.jobTitle, props.contact.company].filter(Boolean).join(' · ') : '',
)
const contactTags = computed(
  () =>
    props.contact?.tagIds.map((id) => props.tags.get(id)).filter((tag): tag is Tag => !!tag) ?? [],
)
</script>

<template>
  <li class="conn-contact-row" :class="{ 'is-selected': props.selected }">
    <label class="conn-row-check">
      <input
        type="checkbox"
        :checked="props.selected"
        :disabled="props.loading"
        @change="$emit('toggle')"
      />
      <span class="visually-hidden">Select {{ props.contact?.fullName ?? 'contact' }}</span>
    </label>
    <component
      :is="props.loading || !props.contact ? 'div' : 'RouterLink'"
      class="conn-contact-link"
      :to="props.contact ? { name: 'contact', params: { id: props.contact.id } } : undefined"
    >
      <span class="conn-contact-person">
        <PersonAvatar
          :name="props.contact?.fullName"
          :photo-url="props.contact?.photoUrl"
          :loading="props.loading"
        />
        <span class="conn-contact-ident">
          <strong>
            <SkeletonText v-if="props.loading" width="8rem" />
            <template v-else>
              {{ props.contact?.fullName }}
              <i
                v-if="props.contact?.favourite"
                class="pi pi-star-fill conn-fav-mark"
                aria-label="Favourite"
              ></i>
            </template>
          </strong>
          <small>
            <SkeletonText v-if="props.loading" width="10rem" />
            <template v-else>{{ subtitle || props.contact?.email || 'No company yet' }}</template>
          </small>
        </span>
      </span>
      <span class="conn-contact-tags">
        <template v-if="props.loading"><TagChip loading /></template>
        <template v-else>
          <TagChip v-for="tag in contactTags" :key="tag.id" :name="tag.name" :colour="tag.colour" />
          <span v-if="!contactTags.length" class="conn-muted">No tags</span>
        </template>
      </span>
      <span class="conn-contact-source">
        <span class="conn-mobile-label">Source</span>
        <span>
          <SkeletonText v-if="props.loading" width="6rem" />
          <template v-else>
            <i :class="source?.icon" aria-hidden="true"></i> {{ source?.label }}
          </template>
        </span>
      </span>
      <span class="conn-contact-date">
        <span class="conn-mobile-label">Added</span>
        <span>
          <SkeletonText v-if="props.loading" width="5rem" />
          <template v-else>{{ formatDate(props.contact?.createdAt) }}</template>
        </span>
      </span>
      <i class="pi pi-chevron-right conn-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
