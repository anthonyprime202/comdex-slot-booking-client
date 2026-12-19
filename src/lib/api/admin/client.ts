import { apiBase } from '../client'

export class AdminError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message) }
}

const messages: Record<string, string> = {
  INVALID_CREDENTIALS: 'Incorrect administrator password.',
  LOGIN_RATE_LIMITED: 'Too many sign-in attempts. Try again after the 15-minute rate limit window.',
  ADMIN_NOT_CONFIGURED: 'Administrator authentication is not configured on the server.',
  ORIGIN_FORBIDDEN: 'The backend has not allowed this frontend origin.',
  CSRF_REJECTED: 'The backend rejected the request origin or CSRF header.',
  EXPORT_TOO_LARGE: 'This export exceeds 10,000 records. Narrow the filters and try again.',
}

async function send(path: string, options: { query?: object; signal?: AbortSignal; method?: 'POST' | 'PATCH'; body?: object } = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const query = params.size ? '?' + params.toString() : ''
  let response: Response
  try {
    response = await fetch(apiBase + '/admin' + path + query, {
      credentials: 'include',
      cache: 'no-store',
      signal: options.signal,
      method: options.method ?? 'GET',
      headers: options.method ? { 'Content-Type': 'application/json', 'X-Admin-CSRF': '1' } : undefined,
      body: options.method ? JSON.stringify(options.body ?? {}) : undefined,
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new AdminError(0, 'NETWORK', 'Cannot reach the admin API. Check the backend connection and allowed frontend origin.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { code?: string; message?: string } | null
    const code = body?.code ?? ''
    if (response.status === 401 && path !== '/login' && !options.signal?.aborted) {
      window.dispatchEvent(new Event('comdex-admin-expired'))
    }
    throw new AdminError(response.status, code, messages[code] ?? body?.message ?? 'The admin request failed. Please retry.')
  }
  return response
}

export async function adminRequest<T>(path: string, options?: Parameters<typeof send>[1]): Promise<T> {
  const response = await send(path, options)
  try { return await response.json() as T }
  catch { throw new AdminError(502, 'INVALID_RESPONSE', 'The admin API returned an unexpected response.') }
}

export async function fetchCsv(kind: 'orders' | 'bookings' | 'businesses' | 'payments', query: object) {
  const response = await send('/reports/' + kind + '.csv', { query })
  if (!response.headers.get('Content-Type')?.includes('text/csv')) {
    throw new AdminError(502, 'INVALID_RESPONSE', 'The admin API did not return a CSV file.')
  }
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? kind + '.csv'
  return { blob: await response.blob(), filename }
}
