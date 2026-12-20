import type { OrderStatus, QuoteItem } from '../api'

const key = 'comdex-checkout'
const bookingKey = 'comdex-checkout-bookings'
export type ReceiptBooking = Pick<QuoteItem, 'productCode' | 'includeFifthReel'> & QuoteItem['slots'][number]

export function readReceiptBookings(orderId: string): ReceiptBooking[] | undefined {
  try {
    const raw = sessionStorage.getItem(bookingKey)
    const receipt = raw ? JSON.parse(raw) : undefined
    if (receipt?.orderId === orderId && Array.isArray(receipt.bookings)) return receipt.bookings
  } catch {}
}

export type ReceiptDetails = { firmName:string; membership:boolean }
export function readReceiptDetails(orderId: string): ReceiptDetails | undefined {
  try {
    const receipt = JSON.parse(sessionStorage.getItem(bookingKey) || 'null')
    if (receipt?.orderId === orderId) return receipt.details
  } catch {}
}

export function saveReceiptBookings(orderId: string, bookings: ReceiptBooking[], details: ReceiptDetails) {
  try {
    sessionStorage.setItem(bookingKey, JSON.stringify({ orderId, bookings, details }))
  } catch {}
}
export interface Attempt {
  checkoutId: string
  cancellationToken?: string
  cancellationRequested?: boolean
  awaitingPaymentConfirmation?: boolean
  orderId?: string
  expiresAt?: string
  digest?: string
}

export function newAttempt(): Attempt {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return {
    checkoutId: crypto.randomUUID(),
    cancellationToken: Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(''),
  }
}

export function readAttempt(): Attempt | null {
  const raw = sessionStorage.getItem(key)
  return raw ? JSON.parse(raw) : null
}

export function saveAttempt(attempt: Attempt) {
  sessionStorage.setItem(key, JSON.stringify(attempt))
}

export function forgetAttempt(id: string) {
  if (readAttempt()?.checkoutId === id) sessionStorage.removeItem(key)
}

export function isComplete(result: OrderStatus) {
  return !result.requiresReview && result.status === 'paid' && result.paymentStatus === 'captured'
}

export function isResolved(result: OrderStatus) {
  return !result.requiresReview && (isComplete(result) ||
    (result.status === 'cancelled' && result.paymentStatus !== 'authorized' && result.paymentStatus !== 'captured') ||
    result.paymentStatus === 'refunded')
}

export function isConfirmedCancellation(result: OrderStatus) {
  return result.status === 'cancelled' && result.requiresReview === false && result.checkout === null &&
    (result.paymentStatus === 'pending' || result.paymentStatus === 'failed')
}

// Match an interrupted creation request without storing the customer's details.
export async function requestDigest(request: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(request))
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,'0')).join('')
}
