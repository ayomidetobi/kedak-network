import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as contactsApi from '../services/contacts'
import type { ContactFilters, ContactImportRow, ContactPageParams } from '../services/contacts'
import type { Contact, ContactInput, TagColour } from '../types/network'
import { queryKeys } from './query-keys'

/** Module keys under the shared roots, so invalidating contacts/tags refreshes them too. */
export const contactKeys = {
  page: (params: ContactPageParams) => ['contacts', 'page', params] as const,
  tagCounts: () => ['tags', 'counts'] as const,
}

/** One page of the filtered contact list (Contacts page). */
export function useContactsPage(params: MaybeRefOrGetter<ContactPageParams>) {
  return useQuery({
    queryKey: computed(() => contactKeys.page(toValue(params))),
    queryFn: () => contactsApi.listContactsPage(toValue(params)),
    placeholderData: keepPreviousData,
  })
}

/** Tags with their contact counts (Tags page). */
export function useTagCounts() {
  return useQuery({
    queryKey: contactKeys.tagCounts(),
    queryFn: () => contactsApi.listTagsWithCounts(),
  })
}

export function useContacts(filters: MaybeRefOrGetter<ContactFilters> = {}) {
  return useQuery({
    queryKey: computed(() => queryKeys.contacts.list(toValue(filters))),
    queryFn: () => contactsApi.listContacts(toValue(filters)),
    placeholderData: keepPreviousData,
  })
}

export function useContact(id: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => queryKeys.contacts.detail(toValue(id) ?? '')),
    queryFn: () => contactsApi.getContact(toValue(id)!),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

export function useTags() {
  return useQuery({ queryKey: queryKeys.tags(), queryFn: () => contactsApi.listTags() })
}

function useContactsSaved() {
  const client = useQueryClient()
  return (contact?: Contact) => {
    if (contact) client.setQueryData(queryKeys.contacts.detail(contact.id), contact)
    void client.invalidateQueries({ queryKey: queryKeys.contacts.all() })
    // Tag counts depend on which contacts carry each tag.
    void client.invalidateQueries({ queryKey: contactKeys.tagCounts() })
  }
}

export function useCreateContact() {
  const saved = useContactsSaved()
  return useMutation({
    mutationFn: (input: ContactInput) => contactsApi.createContact(input),
    onSuccess: saved,
  })
}

export function useUpdateContact() {
  const saved = useContactsSaved()
  return useMutation({
    mutationFn: (input: { id: string; patch: ContactInput }) =>
      contactsApi.updateContact(input.id, input.patch),
    onSuccess: saved,
  })
}

export function useDeleteContact() {
  const saved = useContactsSaved()
  return useMutation({
    mutationFn: (id: string) => contactsApi.deleteContact(id),
    onSuccess: () => saved(),
  })
}

export function useDeleteContacts() {
  const saved = useContactsSaved()
  return useMutation({
    mutationFn: (ids: string[]) => contactsApi.deleteContacts(ids),
    onSuccess: () => saved(),
  })
}

/** This month's AI card scans (Scan page). */
export function useScanQuota() {
  return useQuery({
    queryKey: queryKeys.contacts.scanQuota(),
    queryFn: () => contactsApi.getScanQuota(),
    staleTime: 60_000,
  })
}

/** Reads one card photo with the AI reader and stores the new quota. */
export function useScanCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (image: Blob) => contactsApi.scanCard(image),
    onSuccess: (result) => client.setQueryData(queryKeys.contacts.scanQuota(), result.quota),
  })
}

export function useAddNote() {
  const saved = useContactsSaved()
  return useMutation({
    mutationFn: (input: { contactId: string; body: string }) =>
      contactsApi.addNote(input.contactId, input.body),
    onSuccess: saved,
  })
}

export function useDeleteNote() {
  const saved = useContactsSaved()
  return useMutation({
    mutationFn: (input: { contactId: string; noteId: string }) =>
      contactsApi.deleteNote(input.contactId, input.noteId),
    onSuccess: saved,
  })
}

export function useSetTags() {
  const saved = useContactsSaved()
  return useMutation({
    mutationFn: (input: { contactIds: string[]; add: string[]; remove?: string[] }) =>
      contactsApi.setTags(input.contactIds, input.add, input.remove),
    onSuccess: () => saved(),
  })
}

function useTagsSaved() {
  const client = useQueryClient()
  return () => {
    void client.invalidateQueries({ queryKey: queryKeys.tags() })
    void client.invalidateQueries({ queryKey: queryKeys.contacts.all() })
  }
}

export function useCreateTag() {
  const saved = useTagsSaved()
  return useMutation({
    mutationFn: (input: { name: string; colour: TagColour }) => contactsApi.createTag(input),
    onSuccess: saved,
  })
}

export function useUpdateTag() {
  const saved = useTagsSaved()
  return useMutation({
    mutationFn: (input: { id: string; name: string; colour: TagColour }) =>
      contactsApi.updateTag(input.id, input),
    onSuccess: saved,
  })
}

export function useDeleteTag() {
  const saved = useTagsSaved()
  return useMutation({ mutationFn: (id: string) => contactsApi.deleteTag(id), onSuccess: saved })
}

export function useImportContacts() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (rows: ContactImportRow[]) => contactsApi.importContacts(rows),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.contacts.all() })
      void client.invalidateQueries({ queryKey: queryKeys.tags() })
    },
  })
}
