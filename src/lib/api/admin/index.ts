import { adminRequest } from './client'
import type {
  Audit, AuditQuery, Booking, BookingsQuery, Business, BusinessDetail, BusinessPatch, Calendar,
  CancelResult, Dashboard, Discount, DiscountInput, OrderDetail, OrdersQuery, OrderSummary, Page,
  PaymentDetail, PaymentSummary, PaymentsQuery, Product, ProductPatch, Range, ReconcileResult,
  Refund, Search, Session,
} from './types'

export * from './types'
export { AdminError, fetchCsv } from './client'

const get = <T>(path: string, signal?: AbortSignal, query?: object) => adminRequest<T>(path, { signal, query })
const post = <T>(path: string, body?: object) => adminRequest<T>(path, { method: 'POST', body })
const patch = <T>(path: string, body: object) => adminRequest<T>(path, { method: 'PATCH', body })
const entity = (collection: string, id: string) => '/' + collection + '/' + encodeURIComponent(id)

export const admin = {
  session: (signal?: AbortSignal) => get<Session>('/session', signal),
  login: (password: string) => post<{ authenticated: true; expiresAt: string }>('/login', { password }),
  logout: () => post<{ authenticated: false }>('/logout'),
  revoke: () => post<{ authenticated: false }>('/sessions/revoke-all'),
  dashboard: (q: Range, s?: AbortSignal) => get<Dashboard>('/dashboard', s, q),
  orders: (q: OrdersQuery, s?: AbortSignal) => get<Page<OrderSummary>>('/orders', s, q),
  order: (id: string, s?: AbortSignal) => get<OrderDetail>(entity('orders', id), s),
  cancelOrder: (id: string, reason: string) => post<CancelResult>(entity('orders', id) + '/cancel', { reason }),
  cancelItem: (id: string, item: string, reason: string) =>
    post<CancelResult>(entity('orders', id) + '/items/' + encodeURIComponent(item) + '/cancel', { reason }),
  bookings: (q: BookingsQuery, s?: AbortSignal) => get<Page<Booking>>('/bookings', s, q),
  booking: (id: string, s?: AbortSignal) => get<Booking>(entity('bookings', id), s),
  calendar: (month: string, s?: AbortSignal) => get<Calendar>('/bookings/calendar', s, { month }),
  businesses: (q: Search, s?: AbortSignal) => get<Page<Business>>('/businesses', s, q),
  business: (id: string, s?: AbortSignal) => get<BusinessDetail>(entity('businesses', id), s),
  updateBusiness: (id: string, input: BusinessPatch) =>
    patch<{ id: string; gstin: string; firmName: string; email: string; whatsapp: string; createdAt: string }>(entity('businesses', id), input),
  businessOrders: (id: string, q: OrdersQuery, s?: AbortSignal) => get<Page<OrderSummary>>(entity('businesses', id) + '/orders', s, q),
  businessBookings: (id: string, q: BookingsQuery, s?: AbortSignal) => get<Page<Booking>>(entity('businesses', id) + '/bookings', s, q),
  products: (s?: AbortSignal) => get<Product[]>('/products', s),
  product: (id: string, s?: AbortSignal) => get<Product>(entity('products', id), s),
  updateProduct: (id: string, input: ProductPatch) =>
    patch<{ id: string; code: Product['code']; price: number; isActive: boolean }>(entity('products', id), input),
  discounts: (s?: AbortSignal) => get<Discount[]>('/discounts', s),
  discount: (id: string, s?: AbortSignal) => get<Discount>(entity('discounts', id), s),
  createDiscount: (input: DiscountInput) => post<DiscountInput & { id: string }>('/discounts', input),
  updateDiscount: (id: string, input: DiscountInput) => patch<DiscountInput & { id: string }>(entity('discounts', id), input),
  payments: (q: PaymentsQuery, s?: AbortSignal) => get<Page<PaymentSummary>>('/payments', s, q),
  payment: (id: string, s?: AbortSignal) => get<PaymentDetail>(entity('payments', id), s),
  refunds: (id: string, s?: AbortSignal) => get<Refund[]>(entity('payments', id) + '/refunds', s),
  reconcile: (id: string) => post<ReconcileResult>(entity('payments', id) + '/reconcile'),
  audit: (q: AuditQuery, s?: AbortSignal) => get<Page<Audit>>('/audit-logs', s, q),
}
