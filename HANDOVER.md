# Nodly — 15-Minute Production Deployment & Handover Guide

This guide explains how to take **Nodly** from local demo mode to a live, production-hardened deployment with **zero code changes**, purely by swapping environment variables.

---

## 1. Architecture Summary (Plug-and-Play Adapters)

All external infrastructure is abstracted behind `src/lib/adapters/*`:

| Capability | Env Variable | Demo Driver | Production Driver |
| :--- | :--- | :--- | :--- |
| **File Storage** | `STORAGE_DRIVER` | `local` (`.local-storage/` + HMAC signed URLs) | `r2` (Cloudflare R2) or `s3` (AWS S3) |
| **Transactional Email** | `EMAIL_DRIVER` | `console` (logs & dev HTML preview) | `resend` (Resend API) |
| **SMS Alerts (BD + Global)** | `SMS_DRIVER` | `console` (logs & dev SMS outbox) | `twilio` (Global) or `bd_gateway` (BulkSMSBD / SSL Wireless) |
| **Cache & Rate Limiting** | `CACHE_DRIVER` | `memory` (in-process sliding window) | `redis` (Upstash Redis REST) |
| **Online Payments** | `PAYMENT_DRIVER` | `sandbox` (simulated checkout + HMAC webhook) | `live` (Stripe Checkout + webhook verification) |
| **BD Local Payments** | Built-in (`bd-manual.driver.ts`) | Active (`bKash`, `Nagad`, `Bank Transfer`) | Active (`bKash`, `Nagad`, `Bank Transfer`) |

---

## 2. Step-by-Step Production Handover (15 Minutes)

### Step 1 — Provision PostgreSQL (Neon / Supabase / RDS)
Create a PostgreSQL 15+ database with connection pooling enabled:
- Set `DATABASE_URL` to your **pooled** connection string (e.g., `?pgbouncer=true`).
- Set `DIRECT_URL` to your **direct** (non-pooled) connection string for migrations.

### Step 2 — Configure Production `.env` Variables
Copy `.env.example` and populate your production values (in Vercel Project Settings or your host's secrets manager):

```env
# 1. Production URL & DISABLE DEMO MODE
NEXT_PUBLIC_APP_URL="https://portal.youragency.com"
NEXT_PUBLIC_DEMO_MODE="false"

# 2. PostgreSQL
DATABASE_URL="postgresql://user:pass@ep-pooler.region.aws.neon.tech/nodly?sslmode=require&pgbouncer=true"
DIRECT_URL="postgresql://user:pass@ep-direct.region.aws.neon.tech/nodly?sslmode=require"

# 3. BetterAuth Secret (generate via: openssl rand -base64 32)
AUTH_SECRET="your-32-plus-char-random-secret"
BETTER_AUTH_SECRET="your-32-plus-char-random-secret"
BETTER_AUTH_URL="https://portal.youragency.com"
MAGIC_LINK_EXPIRY_MIN="30"

# 4. Cloudflare R2 (Direct-to-Storage Presigned Uploads)
STORAGE_DRIVER="r2"
R2_ACCOUNT_ID="your-cloudflare-account-id"
R2_ACCESS_KEY_ID="your-r2-access-key"
R2_SECRET_ACCESS_KEY="your-r2-secret-key"
R2_BUCKET_NAME="nodly-deliverables"

# 5. Resend Email (Magic Links, Password Reset & HTML Notifications)
EMAIL_DRIVER="resend"
EMAIL_FROM="Your Agency <portal@youragency.com>"
RESEND_API_KEY="re_xxxxxxxxxxxx"

# 5b. SMS Gateway (Global Twilio or Bangladesh BulkSMSBD / SSL Wireless)
SMS_DRIVER="bd_gateway"               # console | twilio | bd_gateway
BD_SMS_API_URL="https://bulksmsbd.net/api/smsapi"
BD_SMS_API_KEY="your-bd-sms-api-key"
BD_SMS_SENDER_ID="YourStudio"
# Or for Twilio:
# SMS_DRIVER="twilio"
# TWILIO_ACCOUNT_SID="ACxxxx"
# TWILIO_AUTH_TOKEN="xxxx"
# TWILIO_FROM_NUMBER="+15551234567"

# 6. Upstash Redis (Caching & Sliding-Window Rate Limits)
CACHE_DRIVER="redis"
UPSTASH_REDIS_REST_URL="https://xxxx.upstash.io"
UPSTASH_REDIS_REST_TOKEN="AXxxxx"

# 7. Stripe Payments (USD Online Checkout)
PAYMENT_DRIVER="live"
STRIPE_SECRET_KEY="sk_live_xxxxxxxxxxxx"
STRIPE_WEBHOOK_SECRET="whsec_xxxxxxxxxxxx"
```

> **Important (Cloudflare R2 CORS):** Add a CORS policy on your R2 bucket allowing `PUT` and `GET` from `https://portal.youragency.com` so browser direct-to-R2 presigned uploads succeed.

### Step 3 — Run Database Migrations
Apply the production SQL migrations (never use `db push` in production):

```bash
npm ci
npx prisma migrate deploy
```

*(Optional)* Seed initial demo data on staging only:
```bash
npm run db:seed
```

### Step 4 — Configure Stripe Webhook
In your Stripe Dashboard -> Developers -> Webhooks, add endpoint:
- **URL:** `https://portal.youragency.com/api/v1/webhooks/stripe`
- **Event:** `checkout.session.completed`
- Paste the signing secret into `STRIPE_WEBHOOK_SECRET`.

### Step 5 — Customize White-Labeling & BD Payment Accounts
1. Sign in as Agency Owner and open **`/settings`** to upload your studio logo, set your `#RRGGBB` brand accent color (live CSS variable override), and configure custom domain metadata.
2. Update your studio's bKash / Nagad / Bank Transfer account details in `src/lib/adapters/payment/bd-manual.driver.ts`.

### Step 6 — Final Security Checklist
- [ ] `NEXT_PUBLIC_DEMO_MODE` is strictly `"false"` (verifies 1-click Demo Role Switcher is hidden and `/api/v1/auth/demo-switch` returns `404`).
- [ ] `BETTER_AUTH_SECRET` is a cryptographically strong 32+ character string.
- [ ] `CACHE_DRIVER="redis"` is enabled so rate limiting is shared across serverless instances.
- [ ] `GET /api/auth/ok` returns `{"status":"ok"}`.
- [ ] Test a full Client Magic Link login, deliverable upload, visual pin annotation, approval lock, and PDF receipt download.
