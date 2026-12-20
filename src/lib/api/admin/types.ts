import type { Day, ProductCode, Time } from '../types'

export type { ProductCode } from '../types'
export type OrderState = 'pending' | 'paid' | 'cancelled'
export type PaymentState = 'pending' | 'authorized' | 'captured' | 'failed' | 'refunded'
export type BookingState = 'pending' | 'confirmed'
export type Money = number | string
export interface Session { authenticated: true; createdAt: string; expiresAt: string }
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number; totalPages: number }
export interface Range { from?: string; to?: string }
export interface Paging extends Range { page?: number; pageSize?: number; direction?: 'asc' | 'desc' }
export interface Search extends Paging { search?: string }
export interface OrdersQuery extends Search {
  status?: OrderState; paymentStatus?: PaymentState; productId?: string; businessId?: string;
  month?: string; sort?: 'date' | 'value'
}
export interface BookingsQuery extends Paging {
  month?: string; day?: Day; time?: Time; businessId?: string; productId?: string; status?: BookingState
}
export interface PaymentsQuery extends Search { status?: PaymentState }
export interface AuditQuery extends Paging { action?: string; entityType?: string; entityId?: string }

export interface Business { contact_person: string | null; products_dealt_in: string | null; id: string; gstin: string; firm_name: string; whatsapp: string; email: string; created_at: string }
export interface BusinessPatch { contactPerson?: string; productsDealtIn?: string; firmName?: string; whatsapp?: string; email?: string }
export interface BusinessDetail extends Business {
  captured_paise: string; refunded_paise: string; hasMembership: boolean;
  orders: Page<OrderSummary>; bookings: Page<Booking>
}
export interface Cancellation { cancelled_at: string | null; cancellation_reason: string | null }
export interface Order extends Cancellation {
  id: string; business_id: string; created_at: string; expires_at: string; subtotal_amount: number;
  discount_amount: number; total_amount: number; status: OrderState; razorpay_order_id: string | null
}
export interface OrderSummary extends Order {
  firm_name: string; gstin: string; item_count: number; captured_paise: string; refunded_paise: string
}
export interface Slot { month: string; day: Day; time: Time }
export interface Reservation extends Slot { id: string; order_item_id: string }
export interface Booking extends Reservation {
  order_id: string; business_id: string; product_id: string; product_code: ProductCode; firm_name: string;
  whatsapp: string; email: string; status: BookingState; expires_at: string; include_fifth_reel: boolean | null
}
export interface Calendar {
  month: string; slots: (Slot & { booking: Booking | null })[];
  reels: (Booking & { date: string })[]; warnings: string[]
}
export interface OrderItem extends Cancellation {
  id: string; product_code: ProductCode; unit_price: number; surcharge_amount: number;
  discount_amount: number; total_amount: number; status: 'placed' | 'cancelled';
  include_fifth_reel: boolean | null; booking_snapshot: Slot[] | null
}
export interface Refund {
  id: string; payment_id: string; amount: number; status: 'pending' | 'processed' | 'failed';
  gateway_created_at: string; reconciled_at: string
}
export interface Payment {
  id: string; order_id: string; razorpay_payment_id: string | null; amount: number; amount_refunded: number;
  status: PaymentState; created_at: string; reconciled_at: string | null
}
export interface PaymentSummary extends Payment {
  order_status: OrderState; razorpay_order_id: string | null; requires_review: boolean
}
export interface PaymentDetail extends Omit<PaymentSummary, 'requires_review'> { total_amount: number; refunds: Refund[] }
export interface OrderDetail {
  order: Order; business: Business; items: OrderItem[]; slots: Reservation[];
  payments: (Payment & { refunds: Refund[] })[]; warnings: string[]
}
export interface CancelResult { cancelled: true; changed: boolean; requiresRefund: boolean }
export interface ReconcileResult { orderId: string; paymentStatus: PaymentState; requiresRefund: boolean; refunds: Refund[] }
export interface Product { id: string; code: ProductCode; price: number; is_active: boolean; sales_count: number }
export interface ProductPatch { price?: number; isActive?: boolean }
export interface DiscountRule { productId: string; type: 'fixed' | 'percentage'; value: number; maxQuantity: number | null }
export interface DiscountInput {
  code: string; once: boolean; expiresAt: string | null; isActive: boolean;
  requirements: string[]; rules: DiscountRule[]
}
export interface Discount extends Omit<DiscountInput, 'expiresAt' | 'isActive'> {
  id: string; expires_at: string | null; is_active: boolean
}
export interface Audit {
  id: string; actor: string; action: string; entity_type: string; entity_id: string | null;
  changes: unknown; reason: string | null; outcome: string; created_at: string
}
export interface Dashboard {
  orders: { total: number; paid: number; pending: number; cancelled: number; order_value_paise: string;
    discounts_paise: string; surcharges_paise: string }
  revenue: { captured_paise: string; confirmed_refunds_paise: string; net_collected_paise: string;
    legacy_refunds_needing_reconciliation: number }
  businesses: number
  productSales: { code: ProductCode; items: number; orders: number }[]
  occupancy: { month: string; occupied: number; confirmed: number; available: number }[]
  upcomingBookings: Booking[]
  reconciliation: Pick<Payment, 'id' | 'order_id' | 'razorpay_payment_id' | 'status'>[]
  recentOrders: OrderSummary[]
  dateBasis: { timezone: 'Asia/Kolkata' } & Record<string, string>
}
