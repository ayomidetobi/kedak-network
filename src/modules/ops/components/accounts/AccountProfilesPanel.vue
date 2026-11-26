<script setup lang="ts">
import { computed, ref } from 'vue'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonRows from '../../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { errorMessage, fieldError } from '../../../../services/errors'
import { formatDate } from '../../../../utils/format'
import { useModerateProfile } from '../../queries/accounts'
import type { OpsAccountRecord, OpsProfileSummary, ProfileModerationAction } from '../../types'
import ReasonDialog from './ReasonDialog.vue'

/**
 * The account's profiles with their public link and visibility, plus staff moderation:
 * unpublish / republish (/@slug) and hide from / restore to people search. Every action asks
 * for confirmation (and a reason where it takes something away) and lands in the audit log.
 */
const props = withDefaults(
  defineProps<{ account?: OpsAccountRecord | null; loading?: boolean }>(),
  { account: null, loading: false },
)

const toast = useToast()
const moderate = useModerateProfile()
const canModerate = computed(() => Boolean(props.account?.permissions.canModerate))

interface Pending {
  profile: OpsProfileSummary
  action: ProfileModerationAction
}
const pending = ref<Pending | null>(null)
const dialogOpen = ref(false)
const dialogError = ref('')
const dialogFieldError = ref('')

const COPY: Record<
  ProfileModerationAction,
  { title: string; action: string; icon: string; danger: boolean; required: boolean; done: string }
> = {
  unpublish: {
    title: 'Unpublish this profile?',
    action: 'Unpublish',
    icon: 'pi pi-eye-slash',
    danger: true,
    required: true,
    done: 'Profile unpublished',
  },
  republish: {
    title: 'Republish this profile?',
    action: 'Republish',
    icon: 'pi pi-eye',
    danger: false,
    required: false,
    done: 'Profile republished',
  },
  hide_from_discovery: {
    title: 'Hide from people search?',
    action: 'Hide from search',
    icon: 'pi pi-filter-slash',
    danger: true,
    required: true,
    done: 'Hidden from people search',
  },
  restore_discovery: {
    title: 'Lift the people-search hold?',
    action: 'Lift hold',
    icon: 'pi pi-search',
    danger: false,
    required: false,
    done: 'People-search hold lifted',
  },
}
const copy = computed(() => (pending.value ? COPY[pending.value.action] : COPY.unpublish))

function open(profile: OpsProfileSummary, action: ProfileModerationAction) {
  pending.value = { profile, action }
  dialogError.value = ''
  dialogFieldError.value = ''
  dialogOpen.value = true
}

async function confirm(reason: string) {
  if (!props.account || !pending.value) return
  dialogError.value = ''
  dialogFieldError.value = ''
  try {
    await moderate.mutateAsync({
      accountId: props.account.id,
      profileId: pending.value.profile.id,
      action: pending.value.action,
      reason,
    })
    toast.add({ severity: 'success', summary: copy.value.done, life: 2400 })
    dialogOpen.value = false
  } catch (error) {
    dialogFieldError.value = fieldError(error, 'reason')
    if (!dialogFieldError.value) dialogError.value = errorMessage(error, 'That didn’t work.')
  }
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-account-profiles">
    <div class="ops-panel-head">
      <h2 id="ops-account-profiles">Profiles</h2>
      <small class="ops-panel-meta">
        <SkeletonText v-if="props.loading" width="5rem" />
        <template v-else-if="props.account">
          {{ props.account.profiles.filter((p) => p.published).length }} of
          {{ props.account.profiles.length }} published
        </template>
      </small>
    </div>

    <ul class="ops-acct-list">
      <SkeletonRows v-if="props.loading" :rows="2" label="Loading profiles">
        <li class="ops-acct-item ops-acct-profile" aria-hidden="true">
          <span class="ops-acct-main">
            <strong><SkeletonText width="9rem" /></strong>
            <small><SkeletonText width="7rem" /></small>
            <span class="ops-acct-badges">
              <span class="ops-badge is-neutral"><SkeletonText width="4rem" /></span>
              <span class="ops-badge is-neutral"><SkeletonText width="5.5rem" /></span>
            </span>
          </span>
        </li>
      </SkeletonRows>
      <template v-else-if="props.account">
        <li
          v-for="profile in props.account.profiles"
          :key="profile.id"
          class="ops-acct-item ops-acct-profile"
        >
          <span class="ops-acct-main">
            <strong>
              {{ profile.name }}
              <span v-if="profile.isPrimary" class="people-you">Primary</span>
            </strong>
            <small>
              <a
                :href="`/@${profile.slug}`"
                target="_blank"
                rel="noopener"
                class="ops-acct-slug"
                :aria-label="`Open /@${profile.slug} in a new tab`"
                >/@{{ profile.slug }}<i class="pi pi-external-link" aria-hidden="true"></i
              ></a>
              · created {{ formatDate(profile.createdAt) }}
            </small>
            <span class="ops-acct-badges">
              <span v-if="profile.published" class="ops-badge is-ok">
                <i class="pi pi-eye" aria-hidden="true"></i>Published
              </span>
              <span
                v-else
                class="ops-badge"
                :class="profile.publishHold ? 'is-danger' : 'is-neutral'"
              >
                <i class="pi pi-eye-slash" aria-hidden="true"></i>
                {{ profile.publishHold ? 'Unpublished by staff' : 'Not published' }}
              </span>
              <span v-if="profile.discoveryHold" class="ops-badge is-danger">
                <i class="pi pi-filter-slash" aria-hidden="true"></i>Hidden from search by staff
              </span>
              <span v-else-if="profile.discoverable" class="ops-badge is-info">
                <i class="pi pi-search" aria-hidden="true"></i>In people search
              </span>
              <span v-else class="ops-badge is-neutral">
                <i class="pi pi-search" aria-hidden="true"></i>Not in search
              </span>
            </span>
            <small v-if="profile.publishHold" class="ops-acct-hold">
              Unpublished {{ formatDate(profile.publishHold.at) }} by {{ profile.publishHold.by }}:
              “{{ profile.publishHold.reason }}”
            </small>
            <small v-if="profile.discoveryHold" class="ops-acct-hold">
              Hidden {{ formatDate(profile.discoveryHold.at) }} by {{ profile.discoveryHold.by }}:
              “{{ profile.discoveryHold.reason }}”
            </small>
          </span>
          <span v-if="canModerate" class="ops-acct-actions">
            <ActionButton
              v-if="profile.published"
              kind="delete"
              compact
              icon="pi pi-eye-slash"
              label="Unpublish"
              @click="open(profile, 'unpublish')"
            />
            <ActionButton
              v-else
              kind="edit"
              compact
              icon="pi pi-eye"
              label="Republish"
              @click="open(profile, 'republish')"
            />
            <ActionButton
              v-if="profile.discoveryHold"
              kind="edit"
              compact
              icon="pi pi-search"
              label="Lift search hold"
              @click="open(profile, 'restore_discovery')"
            />
            <ActionButton
              v-else
              kind="cancel"
              compact
              icon="pi pi-filter-slash"
              label="Hide from search"
              @click="open(profile, 'hide_from_discovery')"
            />
          </span>
        </li>
      </template>
    </ul>
    <p
      v-if="!props.loading && props.account && !props.account.profiles.length"
      class="settings-note"
    >
      This account hasn’t created a profile yet.
    </p>
    <p class="settings-note">
      Unpublishing stops /@slug loading. Hiding from search only removes the profile from people
      search and suggestions; the public page still loads. The owner can’t undo either until you
      lift it.
    </p>

    <ReasonDialog
      v-model:visible="dialogOpen"
      :title="copy.title"
      :action-label="copy.action"
      :action-icon="copy.icon"
      :danger="copy.danger"
      :required="copy.required"
      :reason-label="copy.required ? 'Reason (kept in the audit log)' : 'Note for the audit log'"
      :loading="moderate.isPending.value"
      :error="dialogError"
      :field-error="dialogFieldError"
      @confirm="confirm"
    >
      <template v-if="pending">
        <p v-if="pending.action === 'unpublish'">
          /@{{ pending.profile.slug }} will stop loading for everyone, and its owner can’t publish
          it again until staff republish it.
        </p>
        <p v-else-if="pending.action === 'republish'">
          /@{{ pending.profile.slug }} will load for everyone again.
        </p>
        <p v-else-if="pending.action === 'hide_from_discovery'">
          /@{{ pending.profile.slug }} leaves people search and suggestions. The public page and NFC
          taps keep working.
        </p>
        <p v-else>
          The owner can put /@{{ pending.profile.slug }} back in people search from their settings.
        </p>
      </template>
    </ReasonDialog>
  </section>
</template>
