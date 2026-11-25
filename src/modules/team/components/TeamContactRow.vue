<script setup lang="ts">
import Select from 'primevue/select'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { TeamContact } from '../../../services/team'
import { formatDate } from '../../../utils/format'
import { SOURCE_LABELS } from '../meta'

/** One team contact: who, owner (reassignable), source, shared/private and when it was added. */
const props = withDefaults(
  defineProps<{
    contact?: TeamContact
    loading?: boolean
    ownerName?: string
    ownerOptions?: { value: string; label: string; disabled?: boolean }[]
    canReassign?: boolean
    canShare?: boolean
    busy?: boolean
  }>(),
  {
    contact: undefined,
    loading: false,
    ownerName: '',
    ownerOptions: () => [],
    canReassign: false,
    canShare: false,
    busy: false,
  },
)
defineEmits<{ reassign: [ownerId: string]; share: [shared: boolean] }>()
</script>

<template>
  <div v-if="props.loading || !props.contact" class="team-row team-contact-row">
    <span class="team-row-main">
      <PersonAvatar loading />
      <span class="people-ident">
        <strong><SkeletonText width="8rem" /></strong>
        <small><SkeletonText width="10rem" /></small>
      </span>
    </span>
    <span class="team-cell"
      ><span class="team-cell-label">Owner</span><span><SkeletonText width="6rem" /></span
    ></span>
    <span class="team-cell"
      ><span class="team-cell-label">Source</span><span><SkeletonText width="5rem" /></span
    ></span>
    <span class="team-cell"
      ><span class="team-cell-label">Visibility</span
      ><span class="settings-badge"><SkeletonText width="3.5rem" /></span
    ></span>
    <span class="team-cell"
      ><span class="team-cell-label">Added</span><span><SkeletonText width="5rem" /></span
    ></span>
  </div>
  <div v-else class="team-row team-contact-row" :aria-busy="props.busy || undefined">
    <span class="team-row-main">
      <PersonAvatar :name="props.contact.fullName" :photo-url="props.contact.photoUrl" />
      <span class="people-ident">
        <strong>{{ props.contact.fullName }}</strong>
        <small>{{
          [props.contact.jobTitle, props.contact.company].filter(Boolean).join(' · ') ||
          props.contact.email
        }}</small>
      </span>
    </span>
    <span class="team-cell team-cell-wide">
      <span class="team-cell-label">Owner</span>
      <Select
        v-if="props.canReassign"
        :model-value="props.contact.ownerId"
        :options="
          props.ownerOptions.map((option) => ({
            ...option,
            disabled: option.disabled && option.value !== props.contact?.ownerId,
          }))
        "
        option-label="label"
        option-value="value"
        option-disabled="disabled"
        class="kedak-select kedak-select--small team-owner-select"
        :aria-label="`Owner of ${props.contact.fullName}`"
        :disabled="props.busy"
        @update:model-value="(value: string) => $emit('reassign', value)"
      />
      <span v-else>{{ props.ownerName || 'Former member' }}</span>
    </span>
    <span class="team-cell"
      ><span class="team-cell-label">Source</span
      ><span>{{ SOURCE_LABELS[props.contact.source] }}</span></span
    >
    <span class="team-cell">
      <span class="team-cell-label">Visibility</span>
      <button
        v-if="props.canShare"
        type="button"
        class="settings-badge team-share-toggle"
        :class="props.contact.shared ? 'is-ok' : 'is-warn'"
        :aria-pressed="props.contact.shared"
        :disabled="props.busy"
        :title="props.contact.shared ? 'Make private to the owner' : 'Share with the team'"
        @click="$emit('share', !props.contact.shared)"
      >
        <i :class="props.contact.shared ? 'pi pi-users' : 'pi pi-lock'" aria-hidden="true"></i>
        {{ props.contact.shared ? 'Shared' : 'Private' }}
      </button>
      <span v-else class="settings-badge" :class="props.contact.shared ? 'is-ok' : 'is-warn'">
        <i :class="props.contact.shared ? 'pi pi-users' : 'pi pi-lock'" aria-hidden="true"></i>
        {{ props.contact.shared ? 'Shared' : 'Private' }}
      </span>
    </span>
    <span class="team-cell"
      ><span class="team-cell-label">Added</span
      ><span>{{ formatDate(props.contact.createdAt) }}</span></span
    >
  </div>
</template>
