# Nodly — AI Agent Implementation Blueprint

> **Purpose:** This document is a complete, production-grade architectural & design specification for building **Nodly** (a multi-tenant Freelancer & Agency Client Portal). It is structured as a master context file for AI coding agents to execute sequentially with zero architectural or visual drift.

---

## 1. Core Directives for the AI Agent

Follow these non-negotiable engineering rules across all phases:

1. **Zero-Refactor Handover Architecture (Adapter Pattern):** Never hardcode third-party SDK calls (Storage, Email, Cache, Payment) inside business logic or API routes. All external services MUST go through `src/lib/adapters/*` interfaces driven by environment variables.
2. **Strict Multi-Tenancy (IDOR Prevention):** Every database query for tenant-scoped resources MUST filter by `workspaceId` verified from the authenticated session. Never trust client-supplied `workspaceId` alone.
3. **Dual-Mode Auth (Demo vs. Production):** Implement real authentication (Magic Link + Credentials + RBAC). When `NEXT_PUBLIC_DEMO_MODE="true"`, expose a 1-click Role Switcher (*Agency Owner*, *Team Member*, *Client*) on the login screen. When `"false"`, completely hide demo controls.
4. **Direct-to-Storage Uploads:** Never proxy large files through Next.js API routes. Always generate short-lived Presigned URLs for uploads/downloads (with a local mock fallback in `STORAGE_DRIVER=local`).
5. **Immutable Audit Trail:** Every state-changing mutation (upload, approval, revision request, invoice status change) MUST append a record to `ActivityEvent`. Never expose update/delete endpoints for audit logs.
6. **Type Safety & Validation:** Use strict TypeScript and `Zod` for all API payloads, Server Actions, and environment variables (`src/lib/env.ts`).

---

## 2. Product Overview & Feature Scope

**Nodly** eliminates scattered communication across WhatsApp, email, and Google Drive by providing a single structured workspace for freelancers, digital agencies, and their clients.

### Core & Industrial Features

* **Multi-Tenant Workspaces & White-Labeling:** Custom logo, brand color (CSS variables), and slug/custom domain support.
* **Passwordless Client Portal (`/portal`):** Clients access assigned projects via secure Magic Links without friction.
* **Multitaskable Project Modes:** `WEB` (staging URLs/bugs), `DESIGN` (visual annotations/versions), `RETAINER` (hours/recurring billing).
* **Deliverable Versioning & State Machine:** Strict lifecycle: `DRAFT` -> `IN_REVIEW` -> `REVISION_REQUESTED` -> `APPROVED (LOCKED)`. Enforces `maxRevisions` counter per project.
* **Visual Pin-Point Annotation:** Clients click directly on image/design deliverables to drop `(xPercent, yPercent)` coordinate pins with contextual comments.
* **Side-by-Side Version Comparison:** Compare Deliverable `V(n-1)` vs `V(n)`.
* **Internal vs. Client Comment Separation:** Comments have a `visibility` flag (`INTERNAL` visible only to agency team; `CLIENT` visible to everyone).
* **Hybrid Billing Engine (Global + Bangladesh):** Supports Stripe links (USD) and manual local transfers (bKash, Nagad, Bank Transfer in BDT) where clients submit `trxId` + payment proof screenshot for 1-click agency verification and PDF receipt generation.

---

## 3. Core Color Theme & Design System ("Calm Ink & Deep Emerald")

**Design Philosophy:** Nodly follows the **"Gallery Canvas" Rule**. Because agencies upload colorful designs, websites, and custom logos, 90% of the UI must remain calm, editorial, and neutral so it never clashes with client deliverables. Color is reserved strictly for intent, approvals ("The Nod"), and status clarity. Avoid generic SaaS purple/indigo.

### 3.1 Brand & Action Segmentation

| Segment | Token Name | Hex Code | Usage Guidelines |
| :--- | :--- | :--- | :--- |
| **Primary CTA & Authority** | `--brand-ink` | `#18181B` | Primary buttons, active navigation items, headings, dark badges. |
| **Primary Hover** | `--brand-ink-hover` | `#27272A` | Hover state for primary ink buttons. |
| **Signature "Nod" Accent** | `--brand-accent` | `#0F766E` | Brand logo mark, "Approve / Nod" actions, active progress bars, white-label override target. |
| **Accent Hover** | `--brand-accent-hover` | `#115E59` | Hover state for Emerald Teal approval actions. |
| **Accent Soft Surface** | `--brand-accent-soft` | `#F0FDFA` | Subtle highlight backgrounds for selected deliverables or active focus rings. |

### 3.2 Canvas, Surface & Typography Segmentation

| Segment | Token Name | Hex Code | Usage Guidelines |
| :--- | :--- | :--- | :--- |
| **App Canvas (Background)** | `--bg-canvas` | `#FAFAFA` | Main page background (Warm Alabaster—reduces eye strain vs. pure white). |
| **Elevated Surface (Cards)** | `--bg-surface` | `#FFFFFF` | Cards, modals, deliverable preview containers, sidebars. |
| **Subtle Surface (Inputs/Tabs)** | `--bg-muted` | `#F4F4F5` | Table headers, secondary buttons, inactive tab backgrounds, internal comment bubbles. |
| **Hairline Borders** | `--border-subtle` | `#E4E4E7` | Crisp 1px borders separating cards and sections (prefer borders over heavy drop shadows). |
| **Primary Text** | `--text-primary` | `#09090B` | Main headings, deliverable titles, primary body copy. |
| **Secondary Text** | `--text-secondary` | `#52525B` | Metadata, timestamps, subtitles, descriptions. |
| **Muted / Placeholder Text** | `--text-muted` | `#A1A1AA` | Input placeholders, disabled states, empty-state hints. |

### 3.3 Semantic Status Segmentation (Low-Anxiety Tones)

Use soft pill backgrounds with high-contrast muted text so revision requests feel collaborative rather than punitive:

* **Approved / Paid (`APPROVED`, `PAID`):** Background `#ECFDF5` | Text `#047857` | Border `#A7F3D0`
* **In Review / Active (`IN_REVIEW`, `ACTIVE`):** Background `#F0F9FF` | Text `#0369A1` | Border `#BAE6FD`
* **Revision Requested / Verifying (`REVISION_REQUESTED`, `VERIFYING`):** Background `#FFFBEB` | Text `#B45309` | Border `#FDE68A` *(Amber instead of red to reduce client-agency friction)*
* **Overdue / Urgent (`OVERDUE`, `URGENT`):** Background `#FFF1F2` | Text `#BE123C` | Border `#FECDD3`
* **Draft / Archived (`DRAFT`, `ARCHIVED`):** Background `#F4F4F5` | Text `#52525B` | Border `#E4E4E7`

### 3.4 White-Labeling CSS Variable Override

In `src/app/layout.tsx`, inject the active workspace's `brandColor` directly into the root `--brand-accent` CSS variable. Because all neutral surfaces remain monochrome, swapping `--brand-accent` instantly re-themes the entire client portal without breaking contrast or visual harmony.

---

## 4. System Architecture & Traffic Handling

* **Architecture Style:** Modular Monolith (Next.js App Router) + Edge Offloading + Adapter Pattern.
* **Traffic & Abuse Protection:** Sliding-window Rate Limiting via Upstash Redis (fallback to in-memory Map in demo mode) on all `/api/v1/*` and auth routes.
* **Database Scalability:** PostgreSQL with Connection Pooling (`PgBouncer` / Neon Pooler) to handle serverless traffic spikes.
* **Caching Strategy:** Cache read-heavy workspace branding, RBAC permissions, and dashboard aggregates with 5–15 min TTL; invalidate on mutation.

---

## 5. Tech Stack

* **Framework:** Next.js 15+ (App Router, TypeScript, Server Actions + REST API)
* **UI & Styling:** Tailwind CSS + `shadcn/ui` + Lucide Icons
* **Database & ORM:** PostgreSQL + Prisma ORM
* **Authentication:** Auth.js (NextAuth v5) or BetterAuth (Magic Link + Credentials)
* **Storage:** Cloudflare R2 (S3-compatible) / Local Mock Driver
* **Cache & Rate Limit:** Upstash Redis / In-Memory Driver
* **Email:** Resend / Console Log Driver
* **Validation:** Zod

---

## 6. Folder Structure

```text
nodly/
├── prisma/
│   ├── schema.prisma              # Multi-tenant relational schema
│   ├── migrations/                # SQL migrations
│   └── seed.ts                    # Realistic demo data (Agency, Clients, Projects, Versions, Invoices)
├── src/
│   ├── app/
│   │   ├── (auth)/                # /login, /verify-magic-link (includes Demo Role Switcher)
│   │   ├── (dashboard)/           # Agency Workspace
│   │   │   ├── dashboard/
│   │   │   ├── clients/           # /clients, /clients/[id]
│   │   │   ├── projects/          # /projects, /projects/[id], /milestones, /deliverables, /invoices
│   │   │   ├── activity/          # Immutable audit log viewer
│   │   │   └── settings/          # White-label branding, team RBAC, notifications
│   │   ├── portal/                # Client-Facing Workspace (/portal, /portal/projects/[id])
│   │   └── api/v1/                # REST Endpoints & Webhooks
│   ├── modules/                   # Domain-driven business logic (Services & Repositories)
│   │   ├── workspace/
│   │   ├── clients/
│   │   ├── projects/
│   │   ├── deliverables/          # State machine, versioning, visual annotations
│   │   ├── invoices/              # Hybrid Stripe + bKash/Nagad + PDF receipt
│   │   └── audit/                 # Append-only event logger
│   ├── lib/
│   │   ├── env.ts                 # Zod strict env validator
│   │   ├── db.ts                  # Prisma singleton
│   │   ├── rbac.ts                # requireAuth(), requireWorkspaceRole(), assertTenantAccess()
│   │   ├── rate-limit.ts          # Rate limiter middleware
│   │   └── adapters/              # PLUG-AND-PLAY INFRASTRUCTURE LAYER
│   │       ├── storage/           # interface.ts, local.driver.ts, r2.driver.ts, index.ts
│   │       ├── email/             # interface.ts, console.driver.ts, resend.driver.ts, index.ts
│   │       ├── cache/             # interface.ts, memory.driver.ts, redis.driver.ts, index.ts
│   │       └── payment/           # interface.ts, sandbox.driver.ts, stripe.driver.ts, bd-manual.driver.ts, index.ts
│   └── components/
│       ├── ui/                    # shadcn/ui components styled with Nodly tokens
│       ├── layout/                # Sidebar, Topbar, DemoBanner
│       └── features/              # VisualAnnotator, VersionCompareSlider, ApprovalModal, InvoiceUploader
├── .env.example
└── HANDOVER.md                    # 15-minute client deployment & migration guide
```

---

## 7. Adapter Layer Interfaces (`src/lib/adapters/`)

The AI agent must implement these exact factory patterns so switching `.env` drivers requires zero code changes:

* **Storage Adapter (`STORAGE_DRIVER=local | r2 | s3`):**
  * `getUploadPresignedUrl(key: string, contentType: string, maxSizeBytes: number): Promise<{ uploadUrl: string; fileKey: string }>`
  * `getDownloadSignedUrl(key: string, expiresInSec?: number): Promise<string>`
  * `deleteFile(key: string): Promise<void>`
* **Email Adapter (`EMAIL_DRIVER=console | resend`):**
  * `sendMagicLink(to: string, url: string, workspaceName: string): Promise<void>`
  * `sendNotification(to: string, subject: string, html: string): Promise<void>`
* **Cache Adapter (`CACHE_DRIVER=memory | redis`):**
  * `get<T>(key: string): Promise<T | null>`
  * `set(key: string, value: unknown, ttlSeconds?: number): Promise<void>`
  * `del(key: string): Promise<void>`
  * `checkRateLimit(identifier: string, limit: number, windowSec: number): Promise<{ allowed: boolean; remaining: number }>`
* **Payment Adapter (`PAYMENT_DRIVER=sandbox | live`):**
  * `createCheckoutSession(invoiceId: string, amount: number, currency: string): Promise<{ checkoutUrl: string }>`
  * `verifyWebhookSignature(payload: string, signature: string): Promise<boolean>`

---

## 8. Database Schema Specification (`prisma/schema.prisma`)

Implement the following core entities with composite indexes on `workspaceId`:

* **Enums:**

  * `PlanType`: `SOLO`, `TEAM`, `AGENCY`
  * `MemberRole`: `OWNER`, `ADMIN`, `MEMBER`, `CLIENT`
  * `ProjectMode`: `WEB`, `DESIGN`, `RETAINER`
  * `ProjectStatus`: `ACTIVE`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`
  * `TaskPriority`: `LOW`, `MEDIUM`, `HIGH`, `URGENT`
  * `TaskStatus`: `TODO`, `IN_PROGRESS`, `DONE`
  * `DeliverableType`: `FILE`, `EMBED_LINK`
  * `DeliverableStatus`: `DRAFT`, `IN_REVIEW`, `REVISION_REQUESTED`, `APPROVED`
  * `ApprovalDecision`: `APPROVED`, `CHANGES_REQUESTED`
  * `CommentVisibility`: `INTERNAL`, `CLIENT`
  * `InvoiceStatus`: `DRAFT`, `SENT`, `VERIFYING`, `PAID`, `OVERDUE`
  * `PaymentMethod`: `STRIPE`, `BKASH`, `NAGAD`, `BANK_TRANSFER`

* **Models:**

   1. `Workspace`: `id`, `name`, `slug` (unique), `customDomain` (unique?), `logoUrl?`, `brandColor` (default `#0F766E`), `plan`, `createdAt`, `updatedAt`.
   2. `User`: `id`, `email` (unique), `name`, `avatarUrl?`, `passwordHash?`, `createdAt`.
   3. `WorkspaceMember`: `id`, `workspaceId`, `userId`, `role`, `createdAt`. *(Unique: `[workspaceId, userId]`)*.
   4. `Client`: `id`, `workspaceId`, `userId?`, `name`, `companyName?`, `email`, `phone?`, `portalToken` (unique), `createdAt`.
   5. `Project`: `id`, `workspaceId`, `clientId`, `title`, `description?`, `mode`, `status`, `maxRevisions` (default 3), `usedRevisions` (default 0), `dueDate?`, `createdAt`, `updatedAt`.
   6. `Milestone`: `id`, `projectId`, `title`, `order`, `dueDate?`, `status`.
   7. `Task`: `id`, `milestoneId`, `assigneeId?`, `title`, `priority`, `status`, `dueDate?`.
   8. `Deliverable`: `id`, `projectId`, `title`, `description?`, `type`, `currentVersion` (default 1), `status`, `isLocked` (default false), `createdAt`, `updatedAt`.
   9. `DeliverableVersion`: `id`, `deliverableId`, `versionNumber`, `fileKey` (R2 key or external embed URL), `fileName?`, `fileSize?`, `mimeType?`, `uploadedById`, `createdAt`.
  10. `Annotation`: `id`, `versionId`, `authorId`, `xPercent` (Float), `yPercent` (Float), `content`, `isResolved` (default false), `createdAt`.
  11. `Approval`: `id`, `deliverableId`, `versionId`, `reviewerId`, `decision`, `reason?`, `ipAddress?`, `createdAt`.
  12. `Comment`: `id`, `projectId`, `deliverableId?`, `authorId`, `body`, `visibility`, `createdAt`.
  13. `Invoice`: `id`, `workspaceId`, `projectId`, `invoiceNumber` (unique per workspace), `amount` (Decimal), `currency` (default `"BDT"`), `paymentMethod`, `trxId?`, `proofFileKey?`, `status`, `dueDate`, `paidAt?`, `createdAt`.
  14. `ActivityEvent`: `id`, `workspaceId`, `projectId?`, `actorId`, `action`, `entityType`, `entityId`, `metadata` (Json?), `createdAt`.

---

## 9. REST API Surface (`/api/v1/`)

All endpoints must enforce Rate Limiting + RBAC + Zod validation:

* `POST /api/v1/auth/magic-link` — Generate & send client magic link.
* `POST /api/v1/clients` | `GET /api/v1/clients`
* `POST /api/v1/projects` | `GET /api/v1/projects/:id`
* `POST /api/v1/projects/:id/milestones` | `POST /api/v1/projects/:id/tasks` | `PATCH /api/v1/tasks/:id`
* `POST /api/v1/storage/presign` — Returns Presigned Upload URL.
* `POST /api/v1/projects/:id/deliverables` — Create deliverable or upload new version.
* `POST /api/v1/deliverables/:id/annotations` | `PATCH /api/v1/annotations/:id/resolve`
* `POST /api/v1/deliverables/:id/approvals` — Triggers state machine (`APPROVED` locks deliverable; `CHANGES_REQUESTED` increments `usedRevisions`).
* `POST /api/v1/projects/:id/comments` — Enforces `visibility` filter (`CLIENT` role cannot read or write `INTERNAL` comments).
* `POST /api/v1/projects/:id/invoices` | `POST /api/v1/invoices/:id/submit-proof` (for bKash/Nagad/Bank) | `PATCH /api/v1/invoices/:id/mark-paid`
* `GET /api/v1/activity` — Paginated audit log.

---

## 10. Environment Variables Template (`.env.example`)

```env
# --- App & Demo Mode ---
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_DEMO_MODE="true"          # Set to "false" on production handover

# --- Database (PostgreSQL) ---
DATABASE_URL="postgresql://user:pass@localhost:5432/nodly?pgbouncer=true"
DIRECT_URL="postgresql://user:pass@localhost:5432/nodly"

# --- Auth & Security ---
AUTH_SECRET="replace-with-32-char-random-secret"
MAGIC_LINK_EXPIRY_MIN="30"

# --- Pluggable Adapters ---
STORAGE_DRIVER="local"                # local | r2 | s3
R2_ACCOUNT_ID=""
R2_ACCESS_KEY_ID=""
R2_SECRET_ACCESS_KEY=""
R2_BUCKET_NAME=""

EMAIL_DRIVER="console"                # console | resend
RESEND_API_KEY=""

CACHE_DRIVER="memory"                 # memory | redis
UPSTASH_REDIS_REST_URL=""
UPSTASH_REDIS_REST_TOKEN=""

PAYMENT_DRIVER="sandbox"              # sandbox | live
STRIPE_SECRET_KEY=""
STRIPE_WEBHOOK_SECRET=""
```

---

## 11. Phased Execution Plan (For AI Agent)

Execute these phases strictly in order. Do not skip verification steps.

* **Phase 1: Foundation, Design Tokens & Plug-and-Play Layer**
  1. Initialize Next.js (App Router, TS, Tailwind, shadcn/ui) and Prisma.
  2. Configure Nodly's **Calm Ink & Deep Emerald** CSS variables in `globals.css` and `tailwind.config.ts`.
  3. Create `src/lib/env.ts` with Zod validation.
  4. Implement `prisma/schema.prisma`, run initial migration, and create `prisma/seed.ts` with realistic demo data (1 Agency, 2 Clients, 3 Projects across modes, Deliverables with V1/V2, Annotations, Invoices).
  5. Implement all 4 adapter interfaces and their default demo drivers (`local`, `console`, `memory`, `sandbox`) + production drivers (`r2`, `resend`, `redis`, `stripe`).
  6. Implement Auth + RBAC guards (`src/lib/rbac.ts`) + Demo Role Switcher.
* **Phase 2: Agency Workspace & Core CRUD**
  1. Build `/dashboard`, `/clients`, `/projects`, `/projects/[id]/milestones`, and `/settings` (White-labeling with live `--brand-accent` override).
  2. Wire up `ActivityEvent` audit logging on every mutation.
  3. Implement `INTERNAL` vs `CLIENT` comment threads.
* **Phase 3: Deliverable Versioning, Visual Annotation & Client Portal**
  1. Build Presigned URL upload flow + External Embed support (Figma/Loom/Drive).
  2. Implement Deliverable State Machine (`Draft` -> `In Review` -> `Approved/Locked`) and Revision Limit Counter.
  3. Build `VisualAnnotator` component (click image to pin `(xPercent, yPercent)` comments) and `VersionCompareSlider`.
  4. Build `/portal` and `/portal/projects/[id]` restricted strictly to the logged-in client's assigned projects.
* **Phase 4: Hybrid Billing, Rate Limiting & Handover Polish**
  1. Build `/projects/[id]/invoices` supporting Stripe checkout and BD Manual Payment (`bKash`/`Nagad`/`Bank` TrxID + proof upload + agency verification).
  2. Add PDF Invoice/Receipt export.
  3. Apply Rate Limiting middleware across `/api/v1/*`.
  4. Write `HANDOVER.md` documenting how to swap `.env` variables, run `prisma migrate deploy`, and disable `NEXT_PUBLIC_DEMO_MODE`.