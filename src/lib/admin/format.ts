import type { Money, Payment, ProductCode, Slot } from '../api/admin'

const integers = new Intl.NumberFormat('en-IN')
const dates = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const months = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function currency(value: Money | null | undefined) {
  if (value == null) return '—'
  const paise = BigInt(value)
  const absolute = paise < 0n ? -paise : paise
  return (paise < 0n ? '−' : '') + '₹' + integers.format(absolute / 100n) + '.' + String(absolute % 100n).padStart(2, '0')
}
export function rupees(paise: number) { return (paise / 100).toFixed(2) }
export function refundedAmount(payment: Payment) {
  return payment.status === 'refunded' && !payment.reconciled_at ? 'Unconfirmed' : currency(payment.amount_refunded)
}
export function parseRupees(value: string, min = 0) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim())
  if (!match) throw Error('Enter a rupee amount with at most two decimal places.')
  const paise = BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'))
  if (paise < BigInt(min) || paise > 100000000n) throw Error('Enter a price between ' + currency(min) + ' and ' + currency(100000000) + '.')
  return Number(paise)
}
export function timestamp(value: string | null | undefined) {
  return value ? dates.format(new Date(value)) : '—'
}
export function dateLabel(value: string) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value.slice(0, 10) + 'T00:00:00Z'))
}
export function monthLabel(value: string) { return months.format(new Date(value.slice(0, 7) + '-01T00:00:00Z')) }
export const businessDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(date)
export function shiftDate(value: string, days: number) {
  const date = new Date(value + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
export const timeLabel = { morning: '9 AM', afternoon: '2 PM', evening: '7 PM' } as const
const names: Record<ProductCode, string> = {
  weekly_promo: 'Weekly promotion', daily_promo: 'Full-month promotion', group_membership: 'WhatsApp membership',
}
export const productName = (code: ProductCode) => names[code] ?? code
export const human = (value: string) => value.toLowerCase().replace(/[_.-]/g, ' ').replace(/^./, letter => letter.toUpperCase())
export const slotLabel = (slot: Slot) => [monthLabel(slot.month), human(slot.day), timeLabel[slot.time]].join(' · ')
export const fifthLabel = (value: boolean | null) => value === null ? 'Unknown from historical records' : value ? 'Included' : 'Excluded'
export const shortId = (id: string) => id.length > 18 ? id.slice(0, 8) + '…' + id.slice(-4) : id
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'The request failed. Try again.'
export const uuidPattern = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
export const entityHref = (kind: string, id: string) => '/admin/' + kind + '/' + encodeURIComponent(id)
export const bookingHref = (month: string, id: string) => '/admin/bookings?' + new URLSearchParams({ month: month.slice(0, 7), slot: id })

