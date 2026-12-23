# Public checkout API

## Booking availability

`GET /api/checkout/availability` returns `{ monthly, weekly }`. Months use `YYYY-MM-01`. The monthly window covers six months starting two months after the current month. The weekly window covers four months starting one month after the current month.

Each monthly record has `{ month, status, availableTimes }`. The time options are `morning`, `afternoon` and `evening`. An option appears in `availableTimes` only when all seven weekdays at that time are free. The status is `available` when all three times are free, `partial` when one or two are free, and `booked` when none are free. A month can have status `booked` while individual slots remain available for weekly promotions.

```json
{"month":"2027-03-01","status":"partial","availableTimes":["afternoon","evening"]}
```

Each weekly record has `{ month, availableCount, bookedSlots }`. The count is the number of free recurring weekday/time combinations out of 21. Each booked combination contributes one existing `{ day, month }` entry.

## Customer cancellation

`POST /api/orders/:id/cancel` accepts an order UUID in the path and JSON body `{ "cancellationToken": "64 lowercase hexadecimal characters" }`. The capability must be sent in the JSON body, never in URLs, analytics, logs or error reports. No customer account, GSTIN authorization or admin session is used. Responses have `Cache-Control: no-store`.

Generate 32 random bytes for each new checkout ID and encode them as 64 lowercase hex characters. Send the token as `cancellationToken` when creating the order and retain it privately for retries. A token-bound order requires the original token. Legacy orders can still be retried and expire normally. They cannot gain cancellation rights retroactively.

The server checks that gateway initialization is complete and both Razorpay order snapshots agree with an unpaid order whose recorded attempts are all failed. It reconciles any successful payments it finds. It then locks and rechecks the local order before releasing inventory. Cancellation preserves prices and payment history. A retry with the same token returns the already cancelled status.

The response matches `GET /api/orders/:id/status`.

```ts
interface OrderStatusResponse {
  orderId: string;
  status: 'pending' | 'paid' | 'cancelled';
  paymentStatus: 'pending' | 'authorized' | 'captured' | 'failed' | 'refunded';
  totalAmount: number; // integer INR paise
  currency: 'INR';
  expiresAt: string; // ISO timestamp
  requiresReview: boolean;
  checkout: null | {
    orderId: string;
    razorpayOrderId: string | null;
    amount: number;
    currency: 'INR';
    keyId: string;
    expiresAt: string;
  };
}
```

`paymentStatus: pending` is the existing status convention when there are no payment records. Validation errors return 422. Missing, incorrect, cross-order or legacy capabilities return 403 `INVALID_CANCELLATION_TOKEN`. Ineligible orders, active payments or ambiguous gateway snapshots return 409 `CANCELLATION_UNRESOLVED`. Gateway verification failures return 502 `PAYMENT_GATEWAY_ERROR`. Payment reconciliation can also return its existing mismatch/invalid-gateway errors. After a conflict, refresh order status to observe any reconciled capture.

This is local cancellation. Razorpay can receive a payment after the final gateway snapshot. Such captures continue through late-payment reconciliation, flag the cancelled order for review and never restore slots. No automatic refund or Razorpay cancellation call is made. Gateway semantics follow the [Razorpay order lifecycle](https://razorpay.com/docs/payments/orders).

Apply the generated `20261219080849_customer_cancellation` migration before enabling this flow. It adds only the capability table with an order foreign key. Existing rows and financial history are unchanged.

## Price estimates

`POST /api/checkout/estimate` is public and independent of admin configuration. Send JSON using `Content-Type: application/json`. No GSTIN or session is required.

The promotion selection schema is shared by `POST /api/checkout/estimate`, `POST /api/checkout/quote` and `POST /api/checkout/order`. Quotes and orders also require GSTIN. Order creation takes the quoted total in `expectedTotalAmount`, a `checkoutId`, and the business contact fields `firmName`, `whatsapp` and `email`. Optional fields are `contactPerson` and `productsDealtIn`.

```ts
type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' |
  'friday' | 'saturday' | 'sunday';
type SlotTime = 'morning' | 'afternoon' | 'evening';
type Promotion = {
  productCode: 'weekly_promo';
  month: string; // YYYY-MM-01 within the weekly booking window
  day: Weekday;
  time: SlotTime;
  includeFifthReel: boolean;
} | {
  productCode: 'daily_promo';
  month: string; // YYYY-MM-01 within the monthly booking window
  time: SlotTime;
};
interface EstimateRequest {
  promotions: Promotion[]; // required, at most 100
  includeGroupMembership: boolean; // required
}
interface EstimateResponse {
  isEstimate: true;
  items: {
    productId: string;
    productCode: string;
    discountId: string | null;
    discount: { code: string; type: 'percentage' | 'fixed'; value: number } | null;
    unitPrice: number;
    surchargeAmount: number;
    discountAmount: number;
    totalAmount: number;
    includeFifthReel?: boolean;
    slots: { month: string; day: Weekday; time: SlotTime }[];
  }[];
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: 'INR';
}
```

All monetary numbers are integer paise. Subtotal includes original prices and surcharges. Total subtracts discounts from subtotal. Group membership has an empty slots array. Weekly promotion items include fifth-reel selection metadata.

A daily promotion reserves seven recurring slots at its selected time and includes one reel on every calendar date in that month. Up to three daily promotions can share a month, including within one order, when each selects a different time. A weekly slot at the same month and time overlaps the daily promotion regardless of weekday. Overlaps within a request return `DUPLICATE_SLOT`. Overlaps with an active reservation return `SLOT_UNAVAILABLE`.

Example request (choose a month currently within the booking window)

```json
{"promotions":[{"productCode":"weekly_promo","month":"2027-01-01","day":"friday","time":"morning","includeFifthReel":true}],"includeGroupMembership":true}
```

Pricing reads current products and offers. Estimates exclude once-per-business discounts and assume no existing membership. Get the authoritative total from `/api/checkout/quote` before creating an order. The quote omits owned membership from a bundle and returns 409 `MEMBERSHIP_ALREADY_OWNED` for a duplicate standalone purchase. For membership alone, send an empty promotions array and `includeGroupMembership: true`.

Errors use `{ "code": "...", "message": "..." }`. Invalid request schemas return 422. Selection errors return 400 with `EMPTY_CART`, `INVALID_MONTH`, `INVALID_SURCHARGE` or `DUPLICATE_SLOT`. Availability and configuration conflicts return 409 with `SLOT_UNAVAILABLE` or `PRODUCT_DISABLED`. Unexpected service failures return 500 without internal details.

## Offer display and checkout handoff

`GET /api/checkout/offers` takes no parameters. It returns possible active repeatable rules for enabled products, including conditional offers. An empty array means there are no such rules. No business history is returned.

```ts
type OffersResponse = {
  productCode: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  maxQuantity: number | null;
}[];

type QuoteRequest = EstimateRequest & { gstin: string };
type QuoteResponse = Omit<EstimateResponse, 'isEstimate'>;
type OrderRequest = QuoteRequest & {
  checkoutId: string; // UUID
  expectedTotalAmount: number; // positive quote total in paise
  cancellationToken?: string; // 64 lowercase hex digits
  firmName: string;
  email: string;
  whatsapp: string;
  contactPerson?: string;
  productsDealtIn?: string;
};
type OrderResponse = {
  orderId: string;
  razorpayOrderId: string;
  amount: number;
  currency: 'INR';
  keyId: string;
  expiresAt: string;
};
```

Use the offers list for possible savings only. Fixed values are paise and percentages are whole percent points. Show expected savings from estimate, then use the GSTIN quote's `discountAmount` for actual savings and each item's `discount` for its label. A null discount means no rule applied. Checkout steps confer no eligibility. Order creation rechecks pricing and can return 409 `PRICE_CHANGED`. Retry an existing checkout with its original ID, amount and token.

A weekly (500000) or daily (1800000) promotion qualifies for 10% off each promotion and 100% off one optional WhatsApp membership. Standalone membership costs 49900 paise. The membership rule in the offers list is conditional on a promotion. Round savings per unit to the nearest paise, with halves rounded up. Fifth-reel charges remain outside the discount pending policy confirmation. Read current prices from `GET /api/products`.

The new fields accept nonblank strings up to 120 and 500 characters respectively. Values are trimmed on creation. Existing clients may omit both. A repeat checkout preserves the existing business profile. `GET /api/business/lookup?gstin=...` returns only `{firmName: string | null}`. Local matching and GSTIN format or checksum checks do not establish official verification.

## GSTIN verification

On **Verify GSTIN**, send `POST /api/business/verify` with JSON `{"gstin":"27AAAAA0000A1Z2"}`. Validate the format and checksum first. Reuse the result while the normalized GSTIN is unchanged, clear it on edits, and ignore stale responses. A complete live lookup can use up to 31 provider credits.

HTTP 200 uses `Cache-Control: no-store`. Checkout enables Review for the current GSTIN only when `registration.active` is true. Quote and order payloads are unchanged.

```ts
type GstVerification = {
  gstin: string;
  checkedAt: string; // ISO timestamp of this checkout lookup
  registrationCached: boolean; // registration was served from the provider's cache
  registration: {
    legalName: string;
    tradeName: string | null;
    firmName: string; // trade name, falling back to the legal name
    status: string;
    active: boolean;
    registeredOn: string | null; // YYYY-MM-DD
    taxpayerType: string | null;
    constitution: string | null;
    pan: string | null;
  };
  address: {
    principalAddress: string | null;
    district: string | null;
    state: string | null;
    stateCode: string | null;
    pincode: string | null;
    stateJurisdiction: null;
    centreJurisdiction: null;
  };
  natureOfBusiness: string[] | null;
  hsnSac: null;
  healthScore: { score: number; rating: string | null } | null;
  vendorRisk: {
    score: number;
    level: string | null;
    recommendation: string | null;
  } | null;
  filingHistory: {
    financialYear: string; // e.g. "2026-27"
    expectedReturnTypes: string[] | null;
    totalExpected: number | null;
    totalFiled: number | null;
    compliancePercent: number | null;
    onTimePercent: null;
    periods: Array<{
      returnPeriod: string; // MMYYYY
      returns: Array<{ returnType: string; filedOn: string | null; status: string | null }>;
    }>;
  } | null;
  eligibility: {
    status: "ineligible" | "undetermined";
    criteria: {
      active: boolean;
      registeredAtLeastTwoYears: boolean | null;
      filingOnTimeAtLeast75Percent: null;
      lowVendorRisk: boolean | null;
    };
  };
};
```

- **Registration and business details** — Show the returned status, taxpayer type and lookup time. Use `registration.firmName` to fill the firm name. Show available address fields and activities. Jurisdictions and HSN/SAC are unavailable.
- **Scores** — Show available cards. Both scores are out of 100. A higher vendor risk score means lower risk.
- **Filing** — `compliancePercent` is the percentage filed. The April–March grid shows green ticks for confirmed filings and grey dots where filing is unconfirmed. Due dates and timeliness are unavailable.
- **Verified Group** — Active GSTIN, two years of registration and low vendor risk are informational checks. A failed criterion yields `ineligible`. Eligibility is otherwise `undetermined` while a criterion is unknown.

| HTTP status | Error code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_GSTIN` | Invalid GSTIN format or checksum. |
| 400 | `INVALID_BODY` | Malformed JSON. |
| 404 | `GSTIN_NOT_FOUND` | Registration was not found by the provider. |
| 422 | `VALIDATION_ERROR` | Request body failed schema validation. |
| 429 | `GST_VERIFICATION_RATE_LIMITED` | More than 15 new lookups were started in a rolling minute on this server process. Concurrent requests for the same GSTIN share one lookup. |
| 502 or 503 | `GST_PROVIDER_UNAVAILABLE` | Registration lookup failed, timed out, or the provider is unavailable. An issue limited to an optional lookup instead returns HTTP 200 with that section set to null. |
| 503 | `GST_VERIFICATION_NOT_CONFIGURED` | The server has no GSTIN.cloud API key. |

See the [GSTIN.cloud Developer API reference](https://gstin.cloud/gst-verification-api/#reference) for upstream field definitions and the credit schedule.
