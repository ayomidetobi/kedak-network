/**
 * Errors the service layer can raise. Views only ever show `errorMessage(err)`, so swapping the
 * mock services for HTTP ones (which would map API problem responses to ServiceError) changes
 * nothing in the UI.
 */
export class ServiceError extends Error {
  readonly code: string
  /** Field-level messages, keyed by field name. */
  readonly fields: Record<string, string>

  constructor(message: string, code = 'error', fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ServiceError'
    this.code = code
    this.fields = fields
  }
}

export class NotFoundError extends ServiceError {
  constructor(message = 'That item no longer exists.') {
    super(message, 'not_found')
  }
}

export class NotSignedInError extends ServiceError {
  constructor() {
    super('Please log in to continue.', 'not_signed_in')
  }
}

/**
 * The feature needs backend work that doesn't exist yet (see
 * docs/networking-api-requirements.md). The UI shows a "coming with the API" state for it,
 * never a fake success.
 */
export class PendingIntegrationError extends ServiceError {
  readonly feature: string

  constructor(feature: string, message?: string) {
    super(message ?? `${feature} isn't set up yet.`, 'pending')
    this.name = 'PendingIntegrationError'
    this.feature = feature
  }
}

export function isPending(error: unknown): error is PendingIntegrationError {
  return error instanceof PendingIntegrationError
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof ServiceError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function fieldError(error: unknown, field: string): string {
  return error instanceof ServiceError ? (error.fields[field] ?? '') : ''
}
