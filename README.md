<p align="center">
  <a href="https://getnodly.vercel.app">
    <img src="./public/assets/logo-web.png" alt="Nodly Logo" height="44" />
  </a>
</p>

<h3 align="center">The calm, white-labeled client portal built to get the Nod faster.</h3>

<p align="center">
  Multi-tenant SaaS workspace for freelancers &amp; creative agencies — combining pin-point visual annotations, versioned deliverable approvals, enforced revision caps, 3-channel notifications, and hybrid Global (Stripe USD) + Bangladesh (bKash, Nagad, Bank BDT) billing.
</p>

<p align="center">
  <a href="https://getnodly.vercel.app"><strong>Live Production Demo →</strong></a>
  ·
  <a href="./DESIGN.md">Design System</a>
  ·
  <a href="./HANDOVER.md">Deployment &amp; Handover Guide</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.5-09090B?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19.3-09090B?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-0F766E?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0F766E?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Prisma-6.19-18181B?style=flat-square&logo=prisma" alt="Prisma 6" />
  <img src="https://img.shields.io/badge/PostgreSQL-Cloud_Ready-18181B?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Auth-BetterAuth-047857?style=flat-square" alt="BetterAuth" />
</p>

---

## Why Nodly?

Creative agencies and independent studios lose hours every week to two high-friction bottlenecks: **messy creative review loops** (WhatsApp voice notes, broken Google Drive folders, unlimited unpaid revisions) and **fragmented billing** (chasing local bKash/Nagad screenshots alongside international Stripe clients).

**Nodly** replaces scattered tools with a single, serene, white-labeled operating system engineered around **Calm Ink & Deep Emerald** visual discipline:

- **Zero Client Friction:** Clients never remember passwords—they sign in with branded magic links scoped strictly to their assigned projects.
- **Pin-Point Visual Review:** Clients click directly on designs to drop numbered `(x, y)` coordinate pins, drag a live **`V1 ↔ V2`** comparison slider, and click **Give the Nod** to cryptographically lock finals in an immutable audit log.
- **Scope-Creep Protection:** Hard revision caps (`usedRevisions / maxRevisions`) are enforced server-side and in the UI.
- **Hybrid Global + Bangladesh Billing:** Issue **Stripe (USD)** checkout links or **bKash / Nagad / Bank Transfer (BDT)** invoices with `TrxID` + proof screenshot upload, 1-click agency verification, and automated server-side **PDF Invoices & Payment Receipts** (`pdf-lib`).

---

## Live Demo & Sandbox Roles

Explore every role immediately at **[https://getnodly.vercel.app](https://getnodly.vercel.app)** using the built-in **1-Click Demo Role Switcher** (on `/login` and the top sandbox bar):

| Persona | Role | Email | Default Workspace |
|---|---|---|---|
| **Platform Super Admin** | `SUPER_ADMIN` | `admin@nodly.app` | `/admin` — Multi-tenant governance & adapter telemetry |
| **Agency Owner** | `OWNER` | `owner@studiokotha.com` | `/dashboard` — Studio Kotha (Full financials, branding, BD proofs) |
| **Agency Designer** | `MEMBER` | `maya@studiokotha.com` | `/dashboard` — Task-focused view (assigned tasks & open visual pins) |
| **Bangladesh Client** | `CLIENT` | `tariq@aranya.co` | `/portal` — Aranya Botanicals (BDT · bKash / Nagad / Bank) |
| **Global Client** | `CLIENT` | `elena@northstar.io` | `/portal` — Northstar Analytics (USD · Stripe Checkout) |

> **Demo Password (for manual credentials sign-in):** `nodly-demo-password-2026`

---

## Core Platform Capabilities

### 1. Deliverable Versioning, Visual Annotation & Approvals
- **State Machine:** `DRAFT` → `IN_REVIEW` → `REVISION_REQUESTED` → `APPROVED (LOCKED)`
- **Coordinate Visual Annotator:** Click directly on uploaded artwork (`.png`, `.jpg`, `.webp`, `.svg`) to place numbered `(xPercent, yPercent)` pins with open/resolved thread filters, or embed allowlisted external links (Figma, Loom, Google Drive) inside sandboxed iframes.
- **Draggable `V1 ↔ V2` Compare Slider:** Overlay slider + side-by-side split view with keyboard navigation.
- **Revision Cap Guard:** Automatically blocks further `CHANGES_REQUESTED` submissions once `usedRevisions >= maxRevisions` (with Owner/Admin override controls).

### 2. Multi-Tenant White-Label Client Portal
- **Per-Tenant Isolation:** Every query enforces `workspaceId` (and `clientId` for client sessions) verified from the authenticated BetterAuth session—preventing cross-tenant IDOR.
- **Dynamic Branding:** Each studio sets its logo, `--brand-accent` hex color (strictly sanitized `#RRGGBB`), custom login URL (`/login?workspace=<slug>`), and custom domain support.
- **Strict Comment Isolation:** Agency `INTERNAL` notes are filtered out at the database query layer and are never exposed or leaked in client notifications.
- **Retainer Mode:** Built-in transparent `TimeEntry` hours tracking (`logged / contracted hrs`) alongside milestones and tasks.

### 3. Hybrid Global + Bangladesh Billing Engine
- **Global USD:** Stripe Checkout sessions (`sandbox` or `live`) with HMAC/Stripe webhook verification (`/api/v1/webhooks/stripe`).
- **Bangladesh BDT:** Per-workspace merchant account configuration (`bKash`, `Nagad`, `Bank Transfer`), client 3-way channel switcher, `TrxID` + presigned proof screenshot upload (`VERIFYING`), and 1-click Agency Approve/Reject.
- **Server-Side PDF Generation:** Instant downloadable PDF Invoices & Paid Receipts via `pdf-lib` (`/api/v1/invoices/[id]/pdf`).

### 4. Unified 3-Channel Notifications & Password Recovery
- **White-Labeled HTML Emails:** Table-based, responsive, Outlook/Gmail-compatible Calm Ink templates (`src/lib/email-templates.ts`) dynamically accented with each workspace's brand color.
- **Persistent In-App Notification Center:** Unread counter bell popover mounted across Agency, Client Portal, and Super Admin shells with `"Load older notifications"` pagination and module-level fetch deduplication.
- **Plug-and-Play SMS:** `SMS_DRIVER=console | twilio | bd_gateway` supporting Global (Twilio) and Bangladesh gateways (SSL Wireless, BulkSMSBD, Greenweb).
- **Live Outbox Previewer:** Agency Owners can configure channel/event toggles and preview rendered HTML emails & console SMS payloads inside `/settings` → **Notifications & SMS**.
- **Password Recovery:** Full BetterAuth `/forgot-password` and `/reset-password` flow with rate limiting and anti-enumeration protection.

### 5. Platform Super Admin Control Center (`/admin`)
- Cross-tenant KPIs, multi-tenant workspace provisioning, plan tier management (`SOLO`, `TEAM`, `AGENCY` quotas enforced server-side), tenant suspension (`/suspended`), cross-tenant workspace inspection, user role governance, cross-tenant immutable audit log, and live adapter driver telemetry.

---

## Architecture & Plug-and-Play Adapter Layer

Zero third-party vendor SDKs are hardcoded into business modules. Every infrastructure provider sits behind a clean interface in `src/lib/adapters/*` controlled purely via `.env`:

```mermaid
flowchart LR
  UI["Next.js 16 App Router<br/>Agency · Client Portal · Super Admin"] --> RBAC["BetterAuth + React.cache()<br/>Tenant RBAC & Rate Limiter"]
  RBAC --> MOD["Domain Modules<br/>projects · deliverables · invoices · notifications · admin"]
  MOD --> DB[("PostgreSQL<br/>Prisma 6 ORM")]
  MOD --> ADP["Plug-and-Play Adapters (.env)"]
  ADP --> S["Storage<br/>local ↔ Cloudflare R2 / S3"]
  ADP --> E["Email<br/>console ↔ Resend"]
  ADP --> SMS["SMS<br/>console ↔ Twilio / BD Gateway"]
  ADP --> C["Cache & Rate Limit<br/>memory ↔ Upstash Redis"]
  ADP --> P["Payment<br/>sandbox ↔ Stripe Live + BD Manual"]
```

| Layer | Env Variable | Local / Demo Default | Production Swap |
|---|---|---|---|
| **Storage** | `STORAGE_DRIVER` | `local` (HMAC-signed URLs; `/tmp` safe on Vercel) | `r2` (Cloudflare R2 / S3 presigned URLs) |
| **Email** | `EMAIL_DRIVER` | `console` (captured in live Settings previewer) | `resend` (Resend API) |
| **SMS** | `SMS_DRIVER` | `console` (captured in live Settings previewer) | `twilio` (Global) or `bd_gateway` (Bangladesh) |
| **Cache & Rate Limit** | `CACHE_DRIVER` | `memory` (in-process sliding window) | `redis` (Upstash Redis) |
| **Payments** | `PAYMENT_DRIVER` | `sandbox` (interactive simulated checkout) | `live` (Stripe Live + BD Manual Proofs) |

---

## Performance & Engineering Highlights

- **Co-Located Cloud Execution (`sin1`):** Vercel Serverless Functions (`vercel.json`) and Prisma Postgres (`DATABASE_URL_POOLED`) run in the same Singapore region for low-latency South/Southeast Asia & global access.
- **Per-Request Auth Deduplication:** `React.cache()` collapses repeated `getAuthContext()` lookups across `RootLayout`, shell layouts, and pages into a single joined Prisma query (with a `0ms` zero-cookie fast path on public pages).
- **Instant Route Navigation:** `experimental.staleTimes` (`dynamic: 30s`), hover/focus `<Link>` prefetching, `0ms` active sidebar state, Linear-style `TopProgressBar`, and 11 geometry-matched `loading.tsx` streaming skeletons.
- **Optimistic & Lean Client UX:** `0ms` optimistic task status toggling, non-blocking `React.startTransition()` refreshes, `next/dynamic` code-splitting for heavy modals/compare sliders, `optimizePackageImports` for `lucide-react`, and unified `<Pagination />` / `<ServerPagination />` across every directory and REST API.

---

## Project Structure

```text
e:\Nodly
├── prisma/
│   ├── schema.prisma              # 16 multi-tenant models (Workspace, Project, Deliverable, Invoice, Notification, etc.)
│   ├── migrations/                # Versioned SQL migrations
│   └── seed.ts                    # Idempotent realistic demo seed (2 agencies, 5 personas)
├── public/
│   ├── assets/                    # Optimized Nodly web logo & favicon
│   └── demo-assets/               # Sample deliverables & bKash proof SVGs
├── src/
│   ├── app/
│   │   ├── page.tsx               # Editorial landing page, portal snapshot, USD/BDT pricing, FAQ & footer
│   │   ├── (auth)/                # /login, /signup, /forgot-password, /reset-password, /verify-magic-link
│   │   ├── (dashboard)/           # Agency Workspace: /dashboard, /clients, /projects, /invoices, /activity, /settings
│   │   ├── portal/                # White-labeled Client Portal: /portal, /portal/projects/[id]
│   │   ├── admin/                 # Platform Super Admin Control Center (/admin)
│   │   └── api/v1/                # 30+ rate-limited, RBAC-guarded REST endpoints + BetterAuth
│   ├── components/
│   │   ├── ui/                    # Calm Ink primitives (Button, Card, Badge, Dialog, Skeleton, Pagination)
│   │   ├── layout/                # AgencyShell, Sidebar, PortalShell, NotificationBell, TopProgressBar, DemoBanner
│   │   ├── features/              # VisualAnnotator, VersionCompareSlider, ApprovalModal, InvoiceUploader, CommentThread
│   │   └── landing/               # Static Portal Snapshot & Currency-Switched Pricing
│   ├── lib/
│   │   ├── adapters/              # Plug-and-play storage, email, sms, cache, payment drivers
│   │   ├── auth.ts                # BetterAuth server config (email/password, magic link, password reset)
│   │   ├── rbac.ts                # React.cache() tenant resolver, role guards, admin inspection
│   │   ├── email-templates.ts     # White-labeled Calm Ink responsive HTML email engine
│   │   ├── plans.ts               # SOLO / TEAM / AGENCY server-side quota enforcement
│   │   └── security.ts            # Brand color sanitization, embed domain allowlist, HMAC helpers
│   └── modules/                   # Domain services (workspace, clients, projects, deliverables, invoices, notifications, audit, admin)
├── DESIGN.md                      # Calm Ink & Deep Emerald design system contract
├── HANDOVER.md                    # 15-minute client handover & production env swap guide
└── vercel.json                    # Regional co-location config (sin1)
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** and **npm**
- **PostgreSQL 15+** (or local `npx prisma dev`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```
Update `DATABASE_URL` and `AUTH_SECRET` in `.env` (all 5 infrastructure drivers default to zero-cost local/sandbox modes out of the box).

### 3. Apply Migrations & Seed Demo Data
```bash
npx prisma migrate deploy
npm run db:seed
```

### 4. Run Locally
```bash
# Development server
npm run dev

# Or verify production build locally
npm run typecheck
npm run build
npm start
```

Open **[http://localhost:3000](http://localhost:3000)** and sign in with any of the 5 seeded demo accounts via the 1-click switcher on `/login`.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js Turbopack dev server |
| `npm run build` | Generate Prisma Client & build optimized production bundle |
| `npm start` | Run production Next.js server |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run db:deploy` | Apply pending Prisma SQL migrations |
| `npm run db:seed` | Seed realistic multi-tenant demo data |
| `npm run db:studio` | Open Prisma Studio visual DB browser |

---

## Production Deployment & Handover

1. Link your project on Vercel (`vercel link`) and connect a managed PostgreSQL database (**Prisma Postgres** or **Neon**).
2. Configure production environment variables (`AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL`, and optional `r2` / `resend` / `twilio` / `bd_gateway` / `redis` / `stripe` live keys).
3. Set `NEXT_PUBLIC_DEMO_MODE="false"` to automatically remove all demo banners, demo switchers, and dev outbox endpoints.
4. Run `npx prisma migrate deploy` and deploy with `vercel --prod`.

For a complete 15-minute client handover checklist, see **[HANDOVER.md](./HANDOVER.md)**.

---

<p align="center">
  Built with precision for independent freelancers &amp; creative agencies · <a href="https://getnodly.vercel.app">getnodly.vercel.app</a>
</p>
