export const days = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'] as const
export const times = ['morning','afternoon','evening'] as const
export type Day=typeof days[number]
export type Time=typeof times[number]
export type ProductCode = 'weekly_promo' | 'daily_promo' | 'group_membership'
export interface CatalogProduct { id:string; code:ProductCode; price:number; isActive:boolean }
export type Promotion={productCode:'weekly_promo';month:string;day:Day;time:Time;includeFifthReel:boolean}|{productCode:'daily_promo';month:string;time:Time}
export interface Availability {monthly:{month:string;status:'available'|'partial'|'booked';availableTimes:Time[]}[];weekly:{month:string;availableCount:number;bookedSlots:{day:Day;month?:string;time?:Time}[]}[]}
export interface Business {contactPerson?:string;productsDealtIn?:string;gstin:string;firmName:string;whatsapp:string;email:string}
export interface QuoteRequest {gstin:string;promotions:Promotion[];includeGroupMembership:boolean}
export interface Discount { code:string; type:'percentage'|'fixed'; value:number }
export interface PublicOffer extends Discount { productCode:string; maxQuantity:number|null }
export interface QuoteItem {discount:Discount|null;productId:string;productCode:string;discountId:string|null;unitPrice:number;surchargeAmount:number;discountAmount:number;totalAmount:number;includeFifthReel?:boolean;slots:{month:string;day:Day;time:Time}[]}
export interface Quote {items:QuoteItem[];subtotalAmount:number;discountAmount:number;totalAmount:number;currency:'INR'}
export interface CreateRequest extends QuoteRequest, Business {checkoutId:string;cancellationToken?:string;expectedTotalAmount:number}
export interface Order {orderId:string;razorpayOrderId:string;amount:number;currency:'INR';keyId:string;expiresAt:string}
export interface OrderStatus {orderId:string;status:'pending'|'paid'|'cancelled';paymentStatus:'pending'|'authorized'|'captured'|'failed'|'refunded'|null;totalAmount:number;currency:'INR';expiresAt:string;requiresReview:boolean;checkout:Order|null}
export interface PaymentResult {razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string}

export type EstimateRequest = Omit<QuoteRequest, "gstin">
export interface EstimateResponse extends Quote {isEstimate:true}

export interface GstVerification {
  gstin: string
  checkedAt: string
  sandbox: boolean
  registrationCached: boolean
  registration: {
    legalName: string
    tradeName: string | null
    firmName: string
    status: string
    active: boolean
    registeredOn: string | null
    taxpayerType: string | null
    constitution: string | null
    pan: string | null
  }
  address: {
    principalAddress: string | null
    district: string | null
    state: string | null
    stateCode: string | null
    pincode: string | null
    stateJurisdiction: null
    centreJurisdiction: null
  }
  natureOfBusiness: string[] | null
  hsnSac: null
  healthScore: { score: number; rating: string | null } | null
  vendorRisk: { score: number; level: string | null; recommendation: string | null } | null
  filingHistory: {
    financialYear: string
    expectedReturnTypes: string[] | null
    totalExpected: number | null
    totalFiled: number | null
    compliancePercent: number | null
    onTimePercent: null
    periods: {
      returnPeriod: string
      returns: { returnType: string; filedOn: string | null; status: string | null }[]
    }[]
  } | null
  eligibility: {
    status: 'ineligible' | 'undetermined'
    criteria: {
      active: boolean
      registeredAtLeastTwoYears: boolean | null
      filingOnTimeAtLeast75Percent: null
      lowVendorRisk: boolean | null
    }
  }
}
