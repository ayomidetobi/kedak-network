<script setup lang="ts">
import { computed } from 'vue'
import EmptyState from '../../../../components/EmptyState.vue'
import NoticePanel from '../../../../components/NoticePanel.vue'
import PersonAvatar from '../../../../components/PersonAvatar.vue'
import TextLink from '../../../../components/TextLink.vue'
import SkeletonRows from '../../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { useProfileTeamDirectory } from '../../../../queries/profiles'
import { errorMessage } from '../../../../services/errors'
import type { Profile } from '../../../../types/network'
import SwitchRow from '../SwitchRow.vue'

/**
 * Team directory on the public profile: a switch and a preview of who visitors will see
 * (active members only). Managing the team itself lives in the team module.
 */
const model = defineModel<Profile>({ required: true })
const directory = useProfileTeamDirectory()

const team = computed(() => directory.data.value?.team ?? null)
const visible = computed(() =>
  (directory.data.value?.members ?? []).filter((member) => member.status === 'active'),
)
const hidden = computed(() => (directory.data.value?.members.length ?? 0) - visible.value.length)
</script>

<template>
  <div class="connect-stack">
    <section class="info-card ops-panel" aria-labelledby="team-directory">
      <div class="connect-card-head">
        <h2 id="team-directory">Team directory</h2>
        <TextLink v-if="team" :to="{ name: 'team-members' }">Manage members</TextLink>
      </div>

      <NoticePanel
        v-if="directory.error.value"
        title="Your team couldn’t load."
        tone="warning"
        icon="pi pi-exclamation-triangle"
      >
        {{ errorMessage(directory.error.value) }}
      </NoticePanel>

      <template v-else-if="directory.isPending.value">
        <div class="profiles-switch-row" aria-hidden="true">
          <span class="profiles-switch-copy"
            ><strong><SkeletonText width="14rem" /></strong
            ><small><SkeletonText width="18rem" /></small
          ></span>
        </div>
      </template>

      <EmptyState
        v-else-if="!team"
        icon="pi pi-briefcase"
        title="You’re not part of a team yet"
        text="Create a team to show your colleagues on your profile and manage everyone’s cards in one place."
      >
        <TextLink :to="{ name: 'team' }">Set up a team</TextLink>
      </EmptyState>

      <SwitchRow
        v-else
        v-model="model.showTeam"
        :title="`Show ${team.name} on this profile`"
        text="Visitors see a “Meet the team” section with each active member’s name and title."
      />
    </section>

    <section
      v-if="directory.isPending.value || team"
      class="info-card ops-panel"
      aria-labelledby="team-preview"
    >
      <h2 id="team-preview">Who visitors will see</h2>
      <ul class="profiles-team-preview">
        <SkeletonRows v-if="directory.isPending.value" :rows="4" label="Loading team">
          <li class="connect-mini-row">
            <PersonAvatar loading size="small" />
            <span
              ><strong><SkeletonText width="8rem" /></strong
              ><small><SkeletonText width="6rem" /></small
            ></span>
          </li>
        </SkeletonRows>
        <li v-for="member in visible" v-else :key="member.id" class="connect-mini-row">
          <PersonAvatar :name="member.fullName" :photo-url="member.photoUrl" size="small" />
          <span>
            <strong>{{ member.fullName }}</strong>
            <small>{{ member.jobTitle || 'Team member' }}</small>
          </span>
        </li>
      </ul>
      <p v-if="!directory.isPending.value && !visible.length" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>No active members yet, so the section stays hidden until someone joins.</span>
      </p>
      <p v-if="hidden > 0" class="settings-note">
        <i class="pi pi-eye-slash" aria-hidden="true"></i>
        <span
          >{{ hidden }} invited or suspended member{{
            hidden === 1 ? ' isn’t' : 's aren’t'
          }}
          shown.</span
        >
      </p>
      <p v-if="team && !model.showTeam" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>The directory is hidden on this profile. Turn it on above to show it.</span>
      </p>
    </section>
  </div>
</template>
