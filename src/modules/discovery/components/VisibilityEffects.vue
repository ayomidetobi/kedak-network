<script setup lang="ts">
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'

/**
 * "What this changes": the two independent effects side by side, so nobody thinks hiding from
 * search breaks their link.
 */
const props = withDefaults(
  defineProps<{ discoverable?: boolean; published?: boolean; loading?: boolean }>(),
  { discoverable: false, published: true, loading: false },
)
</script>

<template>
  <table class="discovery-effects">
    <caption class="visually-hidden">
      What search visibility changes
    </caption>
    <tbody>
      <tr>
        <th scope="row">
          <i class="pi pi-search" aria-hidden="true"></i>
          Appears in people search &amp; suggestions
        </th>
        <td>
          <SkeletonText v-if="props.loading" width="2.5rem" />
          <span v-else-if="props.discoverable && props.published" class="settings-badge is-ok">
            <i class="pi pi-check" aria-hidden="true"></i> Yes
          </span>
          <span v-else class="settings-badge is-warn">
            <i class="pi pi-eye-slash" aria-hidden="true"></i> No
          </span>
        </td>
      </tr>
      <tr>
        <th scope="row">
          <i class="pi pi-link" aria-hidden="true"></i>
          Profile link (/@username) works for anyone
        </th>
        <td>
          <span class="settings-badge is-ok">
            <i class="pi pi-check" aria-hidden="true"></i> Always (while published)
          </span>
        </td>
      </tr>
    </tbody>
  </table>
  <p v-if="!props.loading && props.discoverable && !props.published" class="settings-note">
    <i class="pi pi-info-circle" aria-hidden="true"></i>
    <span
      >This profile is unpublished, so it isn’t listed even with search visibility on. Publish it
      below.</span
    >
  </p>
</template>
