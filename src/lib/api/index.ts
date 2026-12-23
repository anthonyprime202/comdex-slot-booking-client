import {ApiError,request} from './client'
import type {GstVerification} from './types'
import type {Availability,QuoteRequest,Quote,CreateRequest,Order,OrderStatus,PaymentResult,EstimateRequest,EstimateResponse,PublicOffer,CatalogProduct} from './types'
export * from './types'
export {ApiError} from './client'
export {openPayment,loadRazorpay} from './payment'
export const getCheckoutAvailability=(signal?:AbortSignal)=>request<Availability>('/checkout/availability',undefined,signal)
export const getProductCatalog=(signal?:AbortSignal)=>request<CatalogProduct[]>('/products',undefined,signal)
export const lookupBusiness=(gstin:string,signal?:AbortSignal)=>request<{firmName:string|null}>(`/business/lookup?gstin=${encodeURIComponent(gstin)}`,undefined,signal)
export const verifyBusiness=(gstin:string,signal?:AbortSignal)=>request<GstVerification>('/business/verify',{gstin},signal)
export const getCheckoutQuote=(r:QuoteRequest,signal?:AbortSignal)=>request<Quote>('/checkout/quote',r,signal)
export const createOrder=(r:CreateRequest)=>request<Order>('/checkout/order',r)
export const verifyPayment=(r:PaymentResult&{orderId:string})=>request<unknown>('/payment/verify',r)
export const getOrderStatus=(id:string,signal?:AbortSignal)=>request<OrderStatus>(`/orders/${encodeURIComponent(id)}/status`,undefined,signal)
export async function cancelOrder(id:string,cancellationToken:string):Promise<OrderStatus> {
  const result=await request<OrderStatus>(`/orders/${encodeURIComponent(id)}/cancel`,{cancellationToken})
  if (result?.orderId !== id ||
      !['pending','paid','cancelled'].includes(result.status) ||
      !['pending','authorized','captured','failed','refunded'].some(status => status === result.paymentStatus) ||
      typeof result.requiresReview !== 'boolean' ||
      !Number.isSafeInteger(result.totalAmount) ||
      result.currency !== 'INR' ||
      !Number.isFinite(Date.parse(result.expiresAt)) ||
      (result.checkout !== null && result.checkout?.orderId !== id)) {
    throw new ApiError(502,'The server returned an unexpected cancellation response. Please try again.')
  }
  return result
}

export const getCheckoutEstimate=(r:EstimateRequest,signal?:AbortSignal)=>request<EstimateResponse>('/checkout/estimate',r,signal)
export const getOffers=(signal?:AbortSignal)=>request<PublicOffer[]>('/checkout/offers',undefined,signal)
