# Nodly — Implementation Progress Tracker

> Master Blueprint: [nodly-ai-implementation-blueprint.md](./nodly-ai-implementation-blueprint.md)
> Stack: Next.js 16 (App Router, TS) • Tailwind CSS v4 • shadcn/ui • PostgreSQL + Prisma 6 • BetterAuth • Zod • `pdf-lib`
> Handover Guide: [HANDOVER.md](./HANDOVER.md)

## Architectural Decisions Locked
- **Authentication:** BetterAuth (`better-auth`) with Email/Password + Magic Link + RBAC + `NEXT_PUBLIC_DEMO_MODE` 1-click Role Switcher.
- **Database Schema:** All 14 blueprint models + BetterAuth tables (`Session`, `Account`, `Verification`), `MilestoneStatus` enum, `stripeSessionId` & `rejectionNote` on `Invoice`, strict tenant isolation via `workspaceId` verification on every query.
- **Revision Limits:** Strict enforcement — clients cannot submit `CHANGES_REQUESTED` once `usedRevisions >= maxRevisions` (Agency Owners/Admins can adjust `maxRevisions` in project settings).
- **Local Storage Driver (`STORAGE_DRIVER=local`):** HMAC-signed presigned URLs routed to `/api/v1/storage/local` storing in `.local-storage/` with path-traversal protection, size/MIME checks, and expiry validation.
- **Security & PDF:** Strict `#RRGGBB` hex validation for `brandColor` CSS injection; HTTPS domain allowlist + sandboxed iframe for `EMBED_LINK`; `pdf-lib` for server-side Invoice & Payment Receipt PDF generation.
- **Hybrid Payment Adapter:** `PAYMENT_DRIVER=sandbox|live` controls Stripe checkout & webhooks; `bd-manual.driver.ts` handles BD local methods (`BKASH`, `NAGAD`, `BANK_TRANSFER`) with `trxId` + proof screenshot upload and 1-click agency verification.

---

## Phase 1: Foundation, Design Tokens & Plug-and-Play Layer
- [x] Initialize Next.js (App Router, TypeScript, Tailwind CSS v4) & install dependencies (`prisma`, `@prisma/client`, `better-auth`, `zod`, `lucide-react`, `pdf-lib`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `resend`, `@upstash/redis`, `stripe`, `tsx`)
- [x] Configure Calm Ink & Deep Emerald design tokens in `src/app/globals.css` & shadcn/ui primitives (`src/components/ui/*`)
- [x] Create strict Zod environment validator (`src/lib/env.ts`) & `.env.example` / `.env`
- [x] Implement `prisma/schema.prisma`, generate Prisma client, run initial migration (`prisma/migrations/20261227071645_init`), and seed realistic demo data (`prisma/seed.ts`)
- [x] Implement all 4 Plug-and-Play Adapters (`src/lib/adapters/`):
  - [x] Storage (`interface`, `local.driver`, `r2.driver`, `index`) + `/api/v1/storage/local` & `/api/v1/storage/presign`
  - [x] Email (`interface`, `console.driver`, `resend.driver`, `index`)
  - [x] Cache & Rate Limit (`interface`, `memory.driver`, `redis.driver`, `index`)
  - [x] Payment (`interface`, `sandbox.driver`, `stripe.driver`, `bd-manual.driver`, `index`)
- [x] Implement BetterAuth (`src/lib/auth.ts`, `src/lib/auth-client.ts`, `/api/auth/[...all]`), RBAC guards (`src/lib/rbac.ts`), Next.js 16 `src/proxy.ts`, Login page (`/login`, `/verify-magic-link`) & 1-click Demo Role Switcher

## Phase 2: Agency Workspace & Core CRUD
- [x] Domain modules (`src/modules/`): `audit`, `workspace`, `clients`, `projects`, `deliverables`, `invoices`
- [x] Agency App Shell (`Sidebar`, `Topbar`, `DemoBanner`, white-label `--brand-accent` injection in `layout.tsx`)
- [x] `/dashboard` — Executive KPIs, active projects, pending approvals, 1-click BD payment proof verification, recent audit activity
- [x] `/clients` & `/clients/[id]` — Client directory, create client, magic link invitation, portal access status
- [x] `/projects`, `/projects/[id]`, `/projects/[id]/milestones`, `/deliverables`, `/invoices` — Project creation (`WEB`, `DESIGN`, `RETAINER`), milestones & tasks CRUD
- [x] `/activity` — Immutable append-only audit log viewer with entity filters & pagination
- [x] `/settings` — White-label branding (live `--brand-accent` color picker & preview, logo URL, custom domain) & team RBAC roster
- [x] `INTERNAL` vs `CLIENT` comment threads with strict server & UI role-based visibility enforcement

## Phase 3: Deliverable Versioning, Visual Annotation & Client Portal
- [x] Presigned upload flow + allowlisted External Embed support (Figma, Loom, Google Drive, etc.)
- [x] Deliverable State Machine (`DRAFT` -> `IN_REVIEW` -> `REVISION_REQUESTED` -> `APPROVED (LOCKED)`) & strict `maxRevisions` counter
- [x] `VisualAnnotator` component — click image to drop `(xPercent, yPercent)` pins, thread list, resolve/reopen toggle
- [x] `VersionCompareSlider` component — interactive draggable overlay & side-by-side split comparison of `V(n-1)` vs `V(n)`
- [x] `ApprovalModal` — 1-click "Give the Nod (Approve & Lock)" & amber "Request Revision" with hard revision budget enforcement
- [x] Client Portal (`/portal` & `/portal/projects/[id]`) strictly scoped to authenticated client's assigned projects (zero internal comments visible)

## Phase 4: Hybrid Billing, Rate Limiting & Handover Polish
- [x] `/projects/[id]/invoices` & Client Portal billing view — create invoices (`STRIPE`, `BKASH`, `NAGAD`, `BANK_TRANSFER`)
- [x] Stripe Checkout session creation (sandbox & live) + `/portal/checkout/sandbox` + HMAC/Stripe webhook verification (`/api/v1/webhooks/stripe`)
- [x] BD Manual Payment flow (`InvoiceUploader` for `trxId` + presigned proof screenshot -> `VERIFYING` -> 1-click agency `PAID` verification or reject)
- [x] Server-side PDF Invoice & Payment Receipt export (`/api/v1/invoices/[id]/pdf`) via `pdf-lib`
- [x] Sliding-window Rate Limiting middleware across all 27 `/api/v1/*` routes
- [x] Write `HANDOVER.md` (15-minute client deployment, `.env` swap, `prisma migrate deploy`, disabling demo mode)

## Phase 5: Platform Super Admin Control Center (`/admin`)
- [x] Add `PlatformRole` (`USER` | `SUPER_ADMIN`) on `User` and `isSuspended` on `Workspace` (`prisma/migrations/20261227080500_add_super_admin`)
- [x] Seed `admin@nodly.app` (`SUPER_ADMIN`) + 2nd tenant workspace (`Pixel & Pulse Studio`)
- [x] Enforce `requireSuperAdmin()` & workspace suspension guard in `src/lib/rbac.ts` & `src/proxy.ts`
- [x] Build `src/modules/admin/index.ts` and `/api/v1/admin/*` routes (`overview`, `workspaces`, `workspaces/[id]`, `users`, `users/[id]/role`)
- [x] Build `/admin` Platform Control Center UI (KPIs, Multi-Tenant Workspaces Manager, Plan/Suspend controls, User & Role Governance, Global Audit Log, Live Adapter Status) + Sidebar/Login/DemoBanner integration

## Phase 6: Option B — Complete Product Polish (All 5 Roles)
- [x] Per-workspace `paymentSettings` JSON on `Workspace` + multi-tenant BD payment isolation (`Studio Kotha` vs `Pixel & Pulse Studio`)
- [x] Adapter-driven Email Notifications (`src/modules/notifications/index.ts`) on deliverable review, approval/revision, BD proof submit, and invoice status changes
- [x] Server-side Plan Quota Enforcement (`SOLO` / `TEAM` / `AGENCY`) in `src/lib/plans.ts`
- [x] Super Admin Cross-Tenant Inspection (`POST/DELETE /api/v1/admin/switch-workspace`, banner + Exit to `/admin`) & `/suspended` tenant notice page
- [x] Agency Settings upgrades: Direct Logo upload (`folder: "branding"`), per-workspace BD payment accounts form, Team Member Invite modal & inline RBAC role switcher
- [x] Project Workspace upgrades: Project Settings & Revision Cap Override modal, Task Assignee dropdown, transparent Retainer `TimeEntry` hours tracker (`18.0 / 40 hrs`), `"Send to Client"` for `DRAFT` invoices, dynamic `OVERDUE` status
- [x] `MEMBER`-focused `/dashboard` (hides financial revenue KPIs, surfaces My Assigned Tasks & Open Client Visual Pins)
- [x] Client Portal upgrades: **"Download Final / V(n)"** button in `VisualAnnotator`, 3-way BDT method switcher (`bKash`/`Nagad`/`Bank`) in `InvoiceUploader`, **"Action Needed"** queue on `/portal`, branded `/login?workspace=<slug>&email=<email>` & dead `portalToken` cleanup

## Phase 7: World-Class UX/UI Psychology & Craft Redesign
- [x] Authored [DESIGN.md](./DESIGN.md) ("Calm Ink & Deep Emerald" Gallery Canvas contract benchmarked against Linear, Notion & Stripe)
- [x] Refined `globals.css` (`tabular-nums`, `text-wrap: balance`, `caret-color`, `prefers-reduced-motion`, exponential ease-out)
- [x] Slimmed global chrome: compact dropdown `DemoBanner` (36px), zero-waste desktop `AgencyShell`, organic `"Powered by Nodly"` growth attribution in `PortalShell`
- [x] Redesigned `/` Landing Page (live Gallery Canvas product showcase with coordinate pins & bKash receipt, Before/After Pain→Relief narrative, 3-column hairline role breakdown, real `SOLO`/`TEAM`/`AGENCY` pricing tiers)
- [x] De-stressed `/login` (Hick's Law clean split surface with single-row sandbox persona selector)
- [x] Eliminated exhausted preview on `/projects/[id]` & `/portal/projects/[id]` (reclaimed 220px+ above the fold via slim borderless header, underline tabs, and moving Retainer Hours into `Milestones & Hours`)
- [x] Replaced card soup across `/dashboard`, `/portal`, `/admin`, `/clients`, `/projects`, `/activity` with single segmented metric strips (`tabular-nums`) and hairline-divided lists
- [x] Applied Progressive Disclosure tabs (`Branding` / `BD Payments` / `Team & Plan`) on `/settings`

## Phase 8: Complete Public SaaS Launch Pages & Brand Identity
- [x] Self-serve Agency Onboarding (`/signup` + `POST /api/v1/auth/signup`) with live white-label portal preview, plan picker, and auto-login
- [x] Agency-wide Billing Hub (`/invoices` — OWNER/ADMIN only, segmented revenue strip, status filters, search, 1-click verify, PDF export) + Sidebar nav
- [x] Custom Calm Ink & Deep Emerald 404 (`not-found.tsx`) & Error Recovery (`error.tsx`) pages
- [x] Read-Mode Legal & Trust pages (`/privacy`, `/terms`) linked from Landing footer & `/signup`
- [x] Optimized official Nodly logo (`logo-web.png`) & favicon (`favicon-web.png`, `src/app/icon.png`, `src/app/apple-icon.png`) across all brand surfaces

## Phase 9: Email Templates, In-App Notifications, SMS Adapter & Password Recovery
- [x] Database schema & migration (`prisma/migrations/20261227100000_notifications_sms`) adding `Notification` model & `Workspace.notificationSettings` JSON + realistic seeded unread alerts across all roles
- [x] Publication-grade White-Labeled HTML Email Template Engine (`src/lib/email-templates.ts`) — Calm Ink & Deep Emerald table-based responsive layout, dynamic workspace accent hairline/button, metadata cards, quote blocks, Outlook/Gmail compatibility
- [x] Plug-and-Play SMS Adapter (`src/lib/adapters/sms/`) driven by `SMS_DRIVER=console|twilio|bd_gateway` supporting Global (Twilio) & Bangladesh gateways (SSL Wireless / BulkSMSBD / Greenweb) + `HANDOVER.md` & `.env.example` docs
- [x] Unified 3-Channel Notification Orchestrator (`src/modules/notifications/index.ts`) wired into EVERY core lifecycle event: Deliverable Ready for Review, Approval/Revision, Visual Annotation Pin, Client Comment (strictly never leaks `INTERNAL` notes), Invoice Issued/Paid/Rejected/Webhook, BD Payment Proof Submitted, Agency Welcome Signup, and Workspace Suspend/Activate
- [x] Persistent In-App Notification Center (`NotificationBell` popover + unread badge + `GET /api/v1/notifications`, `PATCH /api/v1/notifications/read`) mounted across Agency Sidebar/Mobile Header, Client Portal Header, and Super Admin Topbar
- [x] Settings **"Notifications & SMS"** tab (`/settings`) with channel & event toggles, Agency Alert Phone, and live sandboxed **Branded Email Template & SMS Outbox Previewer** (`GET /api/v1/notifications/outbox` in demo mode)
- [x] Complete BetterAuth Password Recovery flow (`/forgot-password`, `/reset-password`, `POST /api/v1/auth/forgot-password`, `sendResetPassword` hook, `"Forgot password?"` link on `/login`)

## Phase 10: Loaders, Skeletons & Full-Stack Performance Engineering
- [x] Calm Ink `Skeleton` primitives (`src/components/ui/skeleton.tsx`) + hardware-friendly `.nodly-shimmer` & `.list-cv-auto` (`content-visibility: auto`) with `prefers-reduced-motion` support
- [x] Linear-style 2.5px `TopProgressBar` (`src/components/layout/top-progress-bar.tsx`) in root layout for immediate click-to-navigation tactile feedback
- [x] 11 geometry-matched Next.js App Router `loading.tsx` streaming skeletons across `/dashboard`, `/projects`, `/projects/[id]`, `/clients`, `/clients/[id]`, `/invoices`, `/activity`, `/settings`, `/portal`, `/portal/projects/[id]`, and `/admin`
- [x] Inline skeletons for `NotificationBell` popover, `VisualAnnotator` image/embed canvas (zero layout pop-in), and `Settings` SMS outbox
- [x] `React.cache()` per-request auth deduplication in `src/lib/rbac.ts` (cuts BetterAuth session lookups from 3x to 1x per request across RootLayout + ShellLayout + Page)
- [x] Eliminated sequential DB & storage waterfalls in `getProjectDetail` (`Promise.all`) and eliminated 8x agency over-fetching on `/portal`
- [x] Bundle & client fetch optimizations: `next.config.ts` (`compress: true`, `optimizePackageImports: ["lucide-react"]`), `next/dynamic` lazy-loading for heavy modals & `VersionCompareSlider`, and module-level in-flight deduplication in `NotificationBell`

## Phase 11: Full-System Pagination & Interactive Landing Upgrade
- [x] Interactive Hero Live Portal Showcase (`src/components/landing/interactive-portal-showcase.tsx`), USD/BDT Currency-Switched Pricing (`pricing-section.tsx`), Objection-Killing FAQ, Closing CTA Band & Structured International SaaS Footer on `/`
- [x] Shared pagination helper (`src/lib/pagination.ts`) & Calm Ink `<Pagination />`, `<ServerPagination />`, and `usePagination()` (`src/components/ui/pagination.tsx`)
- [x] Backwards-compatible REST API pagination (`?page=&pageSize=` with `meta`) on `/api/v1/projects`, `/api/v1/clients`, `/api/v1/admin/workspaces`, `/api/v1/admin/users`, and `/api/v1/notifications` (`hasMore` + `"Load older notifications"` in `NotificationBell`)
- [x] UI pagination wired across Agency Workspace (`/projects` + search, `/clients` + search, `/invoices`, `/activity` upgraded to `<ServerPagination />`, `/settings` Team tab, `/projects/[id]` Invoices & Retainer Time Entries), Super Admin (`/admin` Workspaces, Users & Global Audit Log tabs), and Client Portal (`/portal` Billing & Receipts)

## Phase 9: Email Templates, In-App Notifications, SMS Adapter & Password Recovery
- [x] Database schema & migration (`prisma/migrations/20261227100000_notifications_sms`) adding `Notification` model & `Workspace.notificationSettings` JSON + realistic seeded unread alerts across all roles
- [x] Publication-grade White-Labeled HTML Email Template Engine (`src/lib/email-templates.ts`) — Calm Ink & Deep Emerald table-based responsive layout, dynamic workspace accent hairline/button, metadata cards, quote blocks, Outlook/Gmail compatibility
- [x] Plug-and-Play SMS Adapter (`src/lib/adapters/sms/`) driven by `SMS_DRIVER=console|twilio|bd_gateway` supporting Global (Twilio) & Bangladesh gateways (SSL Wireless / BulkSMSBD / Greenweb) + `HANDOVER.md` & `.env.example` docs
- [x] Unified 3-Channel Notification Orchestrator (`src/modules/notifications/index.ts`) wired into EVERY core lifecycle event: Deliverable Ready for Review, Approval/Revision, Visual Annotation Pin, Client Comment (strictly never leaks `INTERNAL` notes), Invoice Issued/Paid/Rejected/Webhook, BD Payment Proof Submitted, Agency Welcome Signup, and Workspace Suspend/Activate
- [x] Persistent In-App Notification Center (`NotificationBell` popover + unread badge + `GET /api/v1/notifications`, `PATCH /api/v1/notifications/read`) mounted across Agency Sidebar/Mobile Header, Client Portal Header, and Super Admin Topbar
- [x] Settings **"Notifications & SMS"** tab (`/settings`) with channel & event toggles, Agency Alert Phone, and live sandboxed **Branded Email Template & SMS Outbox Previewer** (`GET /api/v1/notifications/outbox` in demo mode)
- [x] Complete BetterAuth Password Recovery flow (`/forgot-password`, `/reset-password`, `POST /api/v1/auth/forgot-password`, `sendResetPassword` hook, `"Forgot password?"` link on `/login`)

## Phase 10: Loaders, Skeletons & Full-Stack Performance Engineering
- [x] Calm Ink `Skeleton` primitives (`src/components/ui/skeleton.tsx`) + hardware-friendly `.nodly-shimmer` & `.list-cv-auto` (`content-visibility: auto`) with `prefers-reduced-motion` support
- [x] Linear-style 2.5px `TopProgressBar` (`src/components/layout/top-progress-bar.tsx`) in root layout for immediate click-to-navigation tactile feedback
- [x] 11 geometry-matched Next.js App Router `loading.tsx` streaming skeletons across `/dashboard`, `/projects`, `/projects/[id]`, `/clients`, `/clients/[id]`, `/invoices`, `/activity`, `/settings`, `/portal`, `/portal/projects/[id]`, and `/admin`
- [x] Inline skeletons for `NotificationBell` popover, `VisualAnnotator` image/embed canvas (zero layout pop-in), and `Settings` SMS outbox
- [x] `React.cache()` per-request auth deduplication in `src/lib/rbac.ts` (cuts BetterAuth session lookups from 3x to 1x per request across RootLayout + ShellLayout + Page)
- [x] Eliminated sequential DB & storage waterfalls in `getProjectDetail` (`Promise.all`) and eliminated 8x agency over-fetching on `/portal`
- [x] Bundle & client fetch optimizations: `next.config.ts` (`compress: true`, `optimizePackageImports: ["lucide-react"]`), `next/dynamic` lazy-loading for heavy modals & `VersionCompareSlider`, and module-level in-flight deduplication in `NotificationBell`

## Phase 11: Full-System Pagination & Interactive Landing Upgrade
- [x] Interactive Hero Live Portal Showcase (`src/components/landing/interactive-portal-showcase.tsx`), USD/BDT Currency-Switched Pricing (`pricing-section.tsx`), Objection-Killing FAQ, Closing CTA Band & Structured International SaaS Footer on `/`
- [x] Shared pagination helper (`src/lib/pagination.ts`) & Calm Ink `<Pagination />`, `<ServerPagination />`, and `usePagination()` (`src/components/ui/pagination.tsx`)
- [x] Backwards-compatible REST API pagination (`?page=&pageSize=` with `meta`) on `/api/v1/projects`, `/api/v1/clients`, `/api/v1/admin/workspaces`, `/api/v1/admin/users`, and `/api/v1/notifications` (`hasMore` + `"Load older notifications"` in `NotificationBell`)
- [x] UI pagination wired across Agency Workspace (`/projects` + search, `/clients` + search, `/invoices`, `/activity` upgraded to `<ServerPagination />`, `/settings` Team tab, `/projects/[id]` Invoices & Retainer Time Entries), Super Admin (`/admin` Workspaces, Users & Global Audit Log tabs), and Client Portal (`/portal` Billing & Receipts)

## Verification & Quality Assurance
- [x] TypeScript type-check (`npm run typecheck`) passes with 0 errors
- [x] Production build (`npm run build`) succeeds with 0 errors across all 65 routes
- [x] PostgreSQL migration applied & realistic demo data seeded cleanly
- [x] Live HTTP/SSR/Auth/RBAC/Notifications/SMS/Password-Reset end-to-end verification suite passed (29/29 checks)
- [ ] Optional manual browser visual walkthrough (open `http://localhost:3000` in Chrome)
