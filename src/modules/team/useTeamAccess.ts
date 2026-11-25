import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useTeamContext } from '../../queries/team'
import type { TeamPermission } from '../../types/network'

/**
 * The signed-in user's place in the team: the team, their member record and what their role
 * allows. Views use `can()` to hide or disable actions; the service enforces the same rules.
 */
export function useTeamAccess() {
  const context = useTeamContext()
  const team = computed(() => context.data.value?.team ?? null)
  const me = computed(() => context.data.value?.me ?? null)
  const hasTeam = computed(() => Boolean(team.value))
  const can = (permission: TeamPermission) =>
    context.data.value?.permissions.includes(permission) ?? false
  return {
    context,
    team,
    me,
    hasTeam,
    can,
    isPending: context.isPending,
    error: context.error,
  }
}

/** A value that follows `source` 300 ms after it stops changing (search boxes). */
export function useDebounced<T>(source: Ref<T>, ms = 300) {
  const value = ref(source.value) as Ref<T>
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(source, (next) => {
    clearTimeout(timer)
    timer = setTimeout(() => (value.value = next), ms)
  })
  onBeforeUnmount(() => clearTimeout(timer))
  return value
}

/** Route location if the route exists (other modules may not be registered yet), else null. */
export function useOptionalRoute() {
  const router = useRouter()
  return (name: string, params?: Record<string, string>): RouteLocationRaw | null =>
    router.hasRoute(name) ? { name, params } : null
}
