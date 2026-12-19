# COMDEX landing page

Frontend built with Svelte 5, TypeScript, Vite and Tailwind CSS.

- `pnpm dev` starts development.
- `pnpm check` runs Svelte and TypeScript checks.
- `pnpm build` creates the production output.

Content lives in `src/lib/data`: plans, brand/contact links, and all 16 reels. Supply each reel's `thumbnail` path and optional verified `views` in `reels.ts`. Place approved media under `public/`. Set `featuredVideo` in `brand.ts` when the custom music video is available. Placeholder artwork is intentionally labeled and does not represent delivered work.

Checkout URLs retain `/checkout?plan=weekly`, `daily`, or `membership` and open the checkout flow. Hosting must fall back to `index.html` for SPA routes; `public/_redirects` provides this for Netlify-compatible hosts. Checkout uses the configured backend HTTP API.

Visual reference: comdex.in's dark grid, geometric typography and violet/blue/cyan palette. The wordmark is replaceable in App.svelte. Google Fonts are optional; system sans-serif fonts provide a fallback.

## Live checkout integration

Run Bun on port 3000 and open the development frontend at `http://localhost:5173`. Vite forwards same-origin `/api/*` requests to Bun. In production, forward `/api/*` to Bun through the HTTPS reverse proxy before applying the SPA fallback.

All HTTP contracts, the fetch wrapper, service functions and Razorpay script loading live in `src/lib/api/`. `src/lib/checkout/Checkout.svelte` maintains the four-stage UI, debounced lookup and quotation, reservation expiry, payment verification, and bounded status polling. `utils.ts` contains presentation and calendar helpers. Daily promotion is the full-month product.

Endpoints: GET `/checkout/availability`, GET `/business/lookup`, POST `/checkout/estimate`, POST `/checkout/quote`, POST `/checkout/order`, POST `/payment/verify`, GET `/orders/{orderId}/status`, POST `/orders/{orderId}/cancel`. Final amounts always come from the server. Product selection prices come from debounced backend estimates. Fifth-reel charges are obtained with isolated estimate requests for eligible selected slots. GSTIN quotation replaces the estimate before payment.

Session storage retains checkout recovery metadata, including the private per-checkout cancellation token for new orders. Order creation and cancellation send the token in the request body. Refresh checks existing order status before resuming payment. Pending/authorized status is polled every 2.5 seconds for up to 90 seconds, then manual refresh is available. An uncertain cancellation keeps the checkout available for a status check or a safe cancellation retry. A gateway callback alone never confirms a booking.

Backend must allow the frontend origin via CORS and supply Razorpay key IDs in order responses. Secrets remain exclusively on the backend. Configure **Razorpay test credentials on the backend** for testing; no frontend secret or mock toggle is used. Full browser payment testing is still required with test credentials, including dismissal, failure, delayed verification, expiry and reload recovery.

Validation: `pnpm check` and `pnpm build`. Live read-only availability, lookup and quotation requests were checked against localhost:3000 and matched the supplied contracts. No payment orders were created during implementation because test credential configuration was not confirmed.

## Administrator console

Open `/admin` to sign in. The console uses relative `/api/admin/*` requests with the backend-managed HTTP-only session cookie. Set `ADMIN_ALLOWED_ORIGINS` to include `http://localhost:5173` in development and the exact HTTPS frontend origin in production. Sign in again after switching to the proxy. See the [admin API deployment contract](../server/docs/admin-api.md) for backend setup.

Booking and reporting dates use Asia/Kolkata. Reconciliation reads Razorpay and updates COMDEX records. Initiate refunds in the Razorpay Dashboard, then reconcile the payment in COMDEX.
