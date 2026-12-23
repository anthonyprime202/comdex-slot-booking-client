# Render backend and Vercel frontend

Set these environment variables on Render using the exact deployed frontend origin, without a trailing slash.

```dotenv
NODE_ENV=production
PUBLIC_ALLOWED_ORIGINS=https://YOUR-FRONTEND.vercel.app
ADMIN_ALLOWED_ORIGINS=https://YOUR-FRONTEND.vercel.app
```

Each allowlist accepts comma-separated exact origins. Public CORS defaults to `http://localhost:5173` in development and requires explicit origins in production. Admin requests use their own strict origin check. Razorpay webhooks work without a browser origin.

Set `DATABASE_URI`, `ADMIN_PASSWORD_HASH`, Razorpay credentials and `GSTIN_API_KEY` on Render. Run reviewed migrations before starting the service with `bun src/index.ts`. The server listens on `0.0.0.0` and uses Render's `PORT` or 3000 locally. See [admin setup](admin-api.md#deployment).

For GST verification, use a sandbox key in development or staging and a live key for real records. Add a shared ingress rate limit when multiple instances or clients share the provider account. See [GSTIN verification](public-api.md#gstin-verification).

## Browser cookies

The frontend calls relative `/api/...` paths. The existing [Vercel rewrite](../vercel.json) forwards them to Render, keeping admin requests same-origin in the browser. Update the rewrite destination if the backend URL changes.

Admin calls use `credentials: 'include'` and send JSON with `X-Admin-CSRF: 1` on mutations. Keep the production cookie Secure, HttpOnly and SameSite=Strict. Forward Origin, Cookie, Set-Cookie and X-Admin-CSRF through the proxy and keep authenticated responses uncached.

HTTPS subdomains on the same site can also call the API directly with credentials and the frontend origin in the backend allowlists. Point Razorpay webhooks directly to `https://YOUR-BACKEND.onrender.com/api/webhooks/razorpay`.
