export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message) }
}

export const apiBase = '/api'

export async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(apiBase + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new ApiError(0, 'Cannot reach COMDEX. Check your connection and try again.')
  }
  if (!response.ok) {
    let message = 'Unable to complete the request. Please try again.'
    let code: string | undefined
    if (response.status === 409) {
      const conflict = await response.json().catch(() => null) as { code?: string } | null
      code = conflict?.code
      if (code === 'MEMBERSHIP_ALREADY_OWNED') message = 'This GSTIN already has a lifetime WhatsApp group membership. To buy membership for a different business, enter its GSTIN.'
      else if (code === 'PRODUCT_DISABLED') message = 'A selected product is no longer available. Remove it from your selection.'
      else if (code === 'BUNDLE_UNAVAILABLE') message = 'The membership offer is currently unavailable. Remove membership to continue with your promotion.'
      else message = 'Availability or pricing changed. Review your refreshed selection.'
    } else if (response.status === 410) message = 'This reservation has expired.'
    else if (response.status === 400 || response.status === 422) message = 'Please check your business details and selections.'
    throw new ApiError(response.status, message, code)
  }
  const text = await response.text()
  if (!text) return undefined as T
  try { return JSON.parse(text) as T }
  catch { throw new ApiError(502, 'The server returned an unexpected response. Please try again.') }
}
