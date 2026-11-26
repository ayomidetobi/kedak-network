/**
 * Business card designer over the Kedak Connect API (Pro and Team: feature `sharing.print-card`).
 *
 *   GET  /connect/profiles/{id}/print-card            design (null until first saved) + quota
 *   PUT  /connect/profiles/{id}/print-card            save the design (422 pointers /design/...)
 *   POST /connect/profiles/{id}/print-card/downloads  consume one download -> quota (409 limit_reached)
 *   GET  /connect/print-card/quota                    this month's downloads
 *   POST /connect/uploads (purpose card-background)   background image for one side
 *
 * The PDF/PNG is generated in the browser; the API only stores the design and counts downloads
 * (calendar month, UTC).
 */
import type { Id } from '../types/network'
import type { PrintCardDesign } from '../modules/sharing/utils/printCard/design'
import { ServiceError } from './errors'
import { get, post, put } from './http'

export interface PrintCardQuota {
  /** Downloads allowed this month; null = unlimited. */
  limit: number | null
  used: number
  /** null = unlimited. */
  remaining: number | null
  /** ISO time the allowance resets (first day of next month, 00:00 UTC). */
  resetsAt: string
}

export interface PrintCardRecord {
  profileId: Id
  /** null until the design was saved once: the designer starts from its defaults. */
  design: PrintCardDesign | null
  updatedAt: string | null
  quota: PrintCardQuota
}

export type PrintCardFormat = 'pdf' | 'png'

export async function getPrintCard(profileId: Id): Promise<PrintCardRecord> {
  return get<PrintCardRecord>(`/connect/profiles/${profileId}/print-card`)
}

export async function savePrintCard(
  profileId: Id,
  design: PrintCardDesign,
): Promise<Omit<PrintCardRecord, 'quota'>> {
  return put(`/connect/profiles/${profileId}/print-card`, { design })
}

export async function recordPrintCardDownload(
  profileId: Id,
  format: PrintCardFormat,
  size: PrintCardDesign['size'],
): Promise<PrintCardQuota> {
  return post<PrintCardQuota>(`/connect/profiles/${profileId}/print-card/downloads`, {
    format,
    size,
  })
}

export async function getPrintCardQuota(): Promise<PrintCardQuota> {
  return get<PrintCardQuota>('/connect/print-card/quota')
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** Uploads a background image for a card side; the API re-encodes it (EXIF stripped). */
export async function uploadCardBackground(file: File): Promise<{ id: string; url: string }> {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) {
    throw new ServiceError('Choose a PNG, JPG or WebP image.', 'invalid_type')
  }
  if (file.size > MAX_IMAGE_BYTES) throw new ServiceError('Images can be up to 5 MB.', 'too_large')
  const form = new FormData()
  form.append('file', file)
  form.append('purpose', 'card-background')
  const result = await post<{ id: string; url: string }>('/connect/uploads', form)
  return { id: result.id, url: result.url }
}
