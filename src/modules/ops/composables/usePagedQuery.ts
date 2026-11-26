import { computed, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { keepPreviousData, useInfiniteQuery, type QueryKey } from '@tanstack/vue-query'
import type { Paged } from '../types'

// --- Page size (remembered) ----------------------------------------------------------------------

export const PAGE_SIZES = [10, 20, 50, 100] as const
export type PageSize = (typeof PAGE_SIZES)[number]
export const PAGE_SIZE_KEY = 'kedak-connect-ops-page-size'

function storedPageSize(): PageSize {
  try {
    const value = Number(localStorage.getItem(PAGE_SIZE_KEY))
    return (PAGE_SIZES as readonly number[]).includes(value) ? (value as PageSize) : 20
  } catch {
    return 20
  }
}

/** The ops lists' page size (10/20/50/100, default 20), shared and remembered in localStorage. */
const pageSize = ref<PageSize>(storedPageSize())
watch(pageSize, (value) => {
  try {
    localStorage.setItem(PAGE_SIZE_KEY, String(value))
  } catch {
    // Storage blocked: the choice still applies for this visit.
  }
})

export function usePageSize(): Ref<PageSize> {
  return pageSize
}

// --- Search (debounced) --------------------------------------------------------------------------

/**
 * `search` is bound to the input; `term` follows it 300ms after typing stops (send `term` to
 * the API). `searching` is true while they differ (show the bars in the search box).
 */
export function useDebouncedSearch(initial = '', wait = 300) {
  const search = ref(initial)
  const term = ref(initial.trim())
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(search, (value) => {
    clearTimeout(timer)
    timer = setTimeout(() => (term.value = value.trim()), wait)
  })
  const searching = computed(() => search.value.trim() !== term.value)
  return { search, term, searching }
}

// --- Cursor pages, one at a time -----------------------------------------------------------------

export interface PagedQueryOptions<T, F extends object> {
  /** Query key for the filters (without cursor/limit), e.g. `(f) => accountKeys.list(f)`. */
  queryKey: (filters: F & { limit: number }) => QueryKey
  /** Filters sent with every page (q, sort, status…). Changing them goes back to page 1. */
  filters: MaybeRefOrGetter<F>
  /** The service call for one page. */
  fetchPage: (query: F & { limit: number; cursor: string | null }) => Promise<Paged<T>>
  /** Page size; defaults to the shared remembered one (usePageSize). */
  pageSize?: Ref<number>
  enabled?: MaybeRefOrGetter<boolean>
}

/**
 * A server-driven list shown one page at a time (house pattern): cursor pages are fetched with
 * useInfiniteQuery and kept, so Previous is instant and Next fetches only when needed. Bind the
 * result to <OpsPager>:
 *
 *   const { search, term, searching } = useDebouncedSearch()
 *   const filters = computed(() => ({ q: term.value || undefined, status: status.value }))
 *   const list = usePagedQuery({
 *     queryKey: (f) => accountKeys.list(f),
 *     filters,
 *     fetchPage: (query) => findAccounts(query),
 *   })
 *   // template: list.items.value, list.pending.value (skeleton rows),
 *   // <OpsPager :paging="list" label="accounts" />
 */
export function usePagedQuery<T, F extends object>(options: PagedQueryOptions<T, F>) {
  const size = options.pageSize ?? pageSize
  const filters = computed(() => ({ ...toValue(options.filters), limit: size.value }))

  const query = useInfiniteQuery({
    queryKey: computed(() => options.queryKey(filters.value)),
    queryFn: ({ pageParam }) => options.fetchPage({ ...filters.value, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last: Paged<T>) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    enabled: computed(() => toValue(options.enabled ?? true)),
  })

  const pageIndex = ref(0)
  watch(
    () => JSON.stringify(filters.value),
    () => (pageIndex.value = 0),
  )

  const pages = computed(() => query.data.value?.pages ?? [])
  const items = computed<T[]>(() => pages.value[pageIndex.value]?.data ?? [])
  const total = computed<number | null>(() => pages.value[0]?.total ?? null)
  const hasPrev = computed(() => pageIndex.value > 0)
  const hasNext = computed(
    () => pageIndex.value + 1 < pages.value.length || Boolean(query.hasNextPage.value),
  )
  const range = computed(() => {
    const start = pageIndex.value * size.value
    return { from: items.value.length ? start + 1 : 0, to: start + items.value.length }
  })
  /** First load (no data yet): render skeleton rows. */
  const pending = computed(() => query.isPending.value)
  /** Showing the previous filters' rows while new ones load. */
  const stale = computed(() => query.isPlaceholderData.value)
  const loadingNext = computed(() => query.isFetchingNextPage.value)

  async function next() {
    if (pageIndex.value + 1 >= pages.value.length) {
      if (!query.hasNextPage.value) return
      await query.fetchNextPage()
    }
    if (pageIndex.value + 1 < pages.value.length) pageIndex.value += 1
  }
  function prev() {
    if (pageIndex.value > 0) pageIndex.value -= 1
  }

  return {
    query,
    items,
    pageIndex,
    pageSize: size,
    total,
    range,
    hasPrev,
    hasNext,
    pending,
    stale,
    loadingNext,
    error: query.error,
    next,
    prev,
  }
}

/** What <OpsPager> needs from usePagedQuery (any item type). */
export interface PagerState {
  pageIndex: Ref<number>
  pageSize: Ref<number>
  total: Readonly<Ref<number | null>>
  range: Readonly<Ref<{ from: number; to: number }>>
  hasPrev: Readonly<Ref<boolean>>
  hasNext: Readonly<Ref<boolean>>
  loadingNext: Readonly<Ref<boolean>>
  next: () => Promise<void> | void
  prev: () => void
}
