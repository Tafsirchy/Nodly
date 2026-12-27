import {
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { InteractivePortalShowcase } from "@/components/landing/interactive-portal-showcase";
import { PricingSection } from "@/components/landing/pricing-section";
import { getAuthContext } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ctx = await getAuthContext().catch(() => null);
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  const workspaceHref = ctx
    ? ctx.isSuperAdmin
      ? "/admin"
      : ctx.role === "CLIENT"
        ? "/portal"
        : "/dashboard"
    : "/login";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#09090B]">
      {/* Minimal Sticky Header (Linear/Notion discipline) */}
      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center">
            <img
              src="/assets/logo-web.png"
              alt="Nodly"
              className="h-6 w-auto"
            />
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-[#52525B] md:flex">
            <a href="#preview" className="transition-colors hover:text-[#09090B]">
              Product
            </a>
            <a href="#workflow" className="transition-colors hover:text-[#09090B]">
              Why Nodly
            </a>
            <a href="#pricing" className="transition-colors hover:text-[#09090B]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {ctx ? (
              <Link
                href={workspaceHref}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#18181B] px-3.5 text-xs font-medium text-white transition hover:bg-[#27272A]"
              >
                Open{" "}
                {ctx.isSuperAdmin
                  ? "Admin Panel"
                  : ctx.role === "CLIENT"
                    ? "Portal"
                    : "Workspace"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center rounded-md px-3 text-xs font-medium text-[#52525B] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#18181B] px-3.5 text-xs font-medium text-white transition hover:bg-[#27272A]"
                >
                  Start Free
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* HERO — Calm Editorial Clarity, Above-the-Fold Product Peek & Single Primary Action */}
        <section className="relative overflow-hidden bg-[radial-gradient(ellipse_70%_45%_at_50%_0%,rgba(15,118,110,0.055),transparent_70%)]">
          <div className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="text-4xl font-semibold tracking-[-0.035em] text-[#09090B] sm:text-[3.5rem] sm:leading-[1.06]">
                The calm client portal built to{" "}
                <span style={{ color: "var(--brand-accent)" }}>get the Nod faster.</span>
              </h1>

              <p className="mx-auto mt-4 max-w-[56ch] text-base leading-relaxed text-[#52525B] [text-wrap:pretty] sm:text-[17px]">
                Share versioned deliverables, collect pin-point visual feedback, lock approvals,
                and verify Stripe or bKash/Nagad payments—all under your studio&apos;s brand.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={ctx ? workspaceHref : "/signup"}
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-[#18181B] px-6 text-sm font-medium text-white shadow-[0_1px_2px_rgba(9,9,11,0.12)] transition hover:bg-[#27272A]"
                >
                  {ctx ? "Continue to Workspace" : "Start Free Agency Portal"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={demoMode ? "/login" : "/login?workspace=studio-kotha"}
                  className="inline-flex h-11 items-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-5 text-sm font-medium text-[#09090B] transition hover:border-[#D4D4D8] hover:bg-[#F4F4F5]"
                >
                  {demoMode ? "Try Live Sandbox" : "Preview Client Login"}
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#52525B]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  Zero client passwords
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  Enforced revision caps
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  Stripe (USD) &amp; bKash/Nagad (BDT)
                </span>
              </div>
            </div>

            {/* ABOVE-THE-FOLD PRODUCT SNAPSHOT — Authentic 1:1 Client Portal Visual Copy */}
            <InteractivePortalShowcase />
          </div>
        </section>

        {/* PAIN -> RELIEF SECTION (Loss Aversion Psychology — zero card soup) */}
        <section id="workflow" className="border-y border-[#E4E4E7] bg-white py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B] sm:text-3xl">
                Designed around how creative agencies actually lose time.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#52525B] sm:text-base">
                Clients judge your craft by how calm your process feels. Replace fragmented tools
                with one predictable studio rhythm.
              </p>
            </div>

            <div className="mt-12 grid gap-10 md:grid-cols-2">
              {/* Before */}
              <div className="space-y-4">
                <p className="text-xs font-semibold text-[#71717A]">Without Nodly</p>
                <ul className="divide-y divide-[#F4F4F5] border-t border-[#E4E4E7] text-sm text-[#52525B]">
                  {[
                    "“Wait, which logo file was final_v3_REAL_final.png?” buried in Google Drive",
                    "Vague WhatsApp voice notes causing 7+ unpaid revision loops",
                    "Accidentally forwarding internal agency pricing notes to a client",
                    "Chasing bKash/Nagad screenshots and manually typing PDF receipts",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-3 py-3.5">
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* With Nodly */}
              <div className="space-y-4">
                <p className="text-xs font-semibold" style={{ color: "var(--brand-accent)" }}>
                  With Nodly
                </p>
                <ul className="divide-y divide-[#F4F4F5] border-t border-[#E4E4E7] text-sm text-[#09090B]">
                  {[
                    "Versioned deliverables with a draggable V1 ↔ V2 comparison slider",
                    "Exact (x, y) visual pins + hard revision cap enforced automatically",
                    "Strict INTERNAL vs. CLIENT comment separation with zero leakage",
                    "Stripe (USD) + bKash/Nagad/Bank (BDT) proof verification & instant PDF receipts",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-3 py-3.5">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0"
                        style={{ color: "var(--brand-accent)" }}
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 3-Column Hairline Role Breakdown */}
            <div className="mt-16 grid divide-y divide-[#E4E4E7] border-t border-[#E4E4E7] md:grid-cols-3 md:divide-x md:divide-y-0">
              {[
                {
                  title: "For Agency Owners",
                  body: "White-label your studio logo, brand accent color, and Bangladesh/Stripe payment accounts. Track revenue, verify proofs in 1 click, and keep an immutable audit log.",
                },
                {
                  title: "For Design & Web Teams",
                  body: "A quiet workspace focused on assigned tasks and unresolved client pins. Compare revisions, log transparent retainer hours, and discuss strategy privately.",
                },
                {
                  title: "For Your Clients",
                  body: "Zero passwords to remember. Clients open a branded magic link, click directly on artwork to leave feedback, give the Nod to lock finals, and download approved files.",
                },
              ].map((col, idx) => (
                <div
                  key={col.title}
                  className={
                    idx === 0
                      ? "py-7 md:pr-8"
                      : idx === 1
                        ? "py-7 md:px-8"
                        : "py-7 md:pl-8"
                  }
                >
                  <h3 className="text-sm font-semibold text-[#09090B]">{col.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#52525B]">{col.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* TRANSPARENT PRICING TIERS WITH USD / BDT SWITCHER */}
        <PricingSection />

        {/* OBJECTION-KILLING CALM FAQ (Zero Card Soup, Native Accessible Disclosure) */}
        <section id="faq" className="border-t border-[#E4E4E7] bg-white py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">
                Questions studios ask before switching.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
                Straight answers on client onboarding, revision protection, and hybrid billing.
              </p>
            </div>

            <div className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7] lg:col-span-8">
              {[
                {
                  q: "Do my clients need to remember a password or install an app?",
                  a: "Never. Clients receive a branded passwordless magic link from your studio name. One click opens their scoped project portal on desktop or mobile—with zero internal agency notes exposed.",
                },
                {
                  q: "How does bKash, Nagad, and Bank Transfer verification work?",
                  a: "You save your studio's merchant or personal account details once in Settings. Clients choose their local channel, enter their TrxID, upload a screenshot proof, and you verify it in 1 click—automatically issuing a clean PDF payment receipt.",
                },
                {
                  q: "What happens when a client hits their project revision limit?",
                  a: "Nodly tracks used vs. allowed revisions automatically (for example, 3 of 3). Once the cap is reached, the Request Revision action locks so scope creep stops politely—while Agency Owners can still override the cap if an extra round is billed.",
                },
                {
                  q: "Can we white-label the portal with our agency logo and colors?",
                  a: "Yes. Every workspace sets its own logo, brand accent color, custom login URL, and white-labeled HTML notification emails—so your clients experience your studio, not a generic third-party tool.",
                },
              ].map((item, idx) => (
                <details key={item.q} open={idx === 0} className="group py-5">
                  <summary className="flex list-none items-center justify-between gap-4 text-sm font-medium text-[#09090B] cursor-pointer [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-[#71717A] transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 max-w-[66ch] text-sm leading-relaxed text-[#52525B]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
        {/* CLOSING CONVERSION BAND (Recency Bias + Single Primary Action) */}
        <section className="border-t border-[#E4E4E7] bg-[#FAFAFA] py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col items-start justify-between gap-8 rounded-2xl border border-[#E4E4E7] bg-white px-7 py-10 sm:px-10 sm:py-12 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B] sm:text-3xl">
                  Give your next client a calmer way to review and pay.
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
                  Launch your white-labeled studio portal in under a minute—with visual pin
                  approvals, revision caps, and Stripe + bKash/Nagad billing built in.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={ctx ? workspaceHref : "/signup"}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#18181B] px-6 text-sm font-medium text-white transition hover:bg-[#27272A]"
                >
                  {ctx ? "Open Workspace" : "Start Free Agency Portal"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login?workspace=studio-kotha"
                  className="inline-flex h-11 items-center rounded-lg border border-[#E4E4E7] bg-white px-5 text-sm font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
                >
                  Preview Client Login
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* STRUCTURED INTERNATIONAL SAAS FOOTER (Linear / Vercel / Stripe Discipline) */}
      <footer className="border-t border-[#E4E4E7] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            {/* Brand Identity & Platform Positioning */}
            <div className="md:col-span-5 lg:col-span-5">
              <Link href="/" className="inline-flex items-center">
                <img
                  src="/assets/logo-web.png"
                  alt="Nodly"
                  className="h-6 w-auto"
                />
              </Link>
              <p className="mt-4 max-w-[36ch] text-xs leading-relaxed text-[#52525B]">
                The white-labeled client portal built for freelancers and creative agencies—combining
                pin-point visual reviews, versioned approvals, and hybrid Global + Bangladesh
                billing.
              </p>

              {/* Calm Operational & Security Strip */}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-medium text-[#52525B]">
                <span className="inline-flex items-center gap-1.5 text-[#047857]">
                  <span
                    className="h-2 w-2 rounded-full bg-[#047857]"
                    aria-hidden="true"
                  />
                  Multi-Tenant Ready
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                  Strict Tenant Isolation
                </span>
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3.5 w-3.5 text-[#52525B]" aria-hidden="true" />
                  Immutable Audit Trail
                </span>
              </div>
            </div>

            {/* Footer Navigation Columns (100% Real Working Routes) */}
            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7 lg:col-span-7"
            >
              <div>
                <h3 className="text-xs font-semibold text-[#09090B]">Product</h3>
                <ul className="mt-3.5 space-y-2.5 text-xs text-[#52525B]">
                  <li>
                    <a href="#preview" className="transition-colors hover:text-[#09090B]">
                      Visual Review &amp; Pins
                    </a>
                  </li>
                  <li>
                    <a href="#workflow" className="transition-colors hover:text-[#09090B]">
                      Why Nodly
                    </a>
                  </li>
                  <li>
                    <a href="#pricing" className="transition-colors hover:text-[#09090B]">
                      Plans &amp; Pricing
                    </a>
                  </li>
                  <li>
                    <Link href="/login" className="transition-colors hover:text-[#09090B]">
                      Interactive Sandbox
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#09090B]">Workspace</h3>
                <ul className="mt-3.5 space-y-2.5 text-xs text-[#52525B]">
                  <li>
                    <Link href="/signup" className="transition-colors hover:text-[#09090B]">
                      Create Agency Portal
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="transition-colors hover:text-[#09090B]">
                      Agency Sign In
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/login?workspace=studio-kotha"
                      className="transition-colors hover:text-[#09090B]"
                    >
                      Branded Client Login
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/forgot-password"
                      className="transition-colors hover:text-[#09090B]"
                    >
                      Reset Password
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <h3 className="text-xs font-semibold text-[#09090B]">Legal &amp; Rails</h3>
                <ul className="mt-3.5 space-y-2.5 text-xs text-[#52525B]">
                  <li>
                    <Link href="/privacy" className="transition-colors hover:text-[#09090B]">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link href="/terms" className="transition-colors hover:text-[#09090B]">
                      Terms of Service
                    </Link>
                  </li>
                  <li className="pt-1 font-mono text-[11px] text-[#71717A]">
                    Stripe · bKash · Nagad · Bank
                  </li>
                </ul>
              </div>
            </nav>
          </div>

          {/* Hairline Bottom Legal & Copyright Bar */}
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#F4F4F5] pt-6 text-xs text-[#71717A]">
            <p>&copy; {new Date().getFullYear()} Nodly. Built for calm agency delivery.</p>
            <p className="font-mono text-[11px] text-[#71717A]">
              USD &amp; BDT Hybrid Billing · Zero-Password Client Portals
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
