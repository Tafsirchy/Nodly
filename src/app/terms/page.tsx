import Link from "next/link";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#09090B]">
      <header className="border-b border-[#E4E4E7] bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <Link href="/" className="flex items-center">
            <img src="/assets/logo-web.png" alt="Nodly" className="h-5 w-auto" />
          </Link>
          <Link href="/" className="text-xs font-medium text-[#52525B] hover:text-[#09090B]">
            ← Back to Nodly
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-14">
        <article className="max-w-[68ch] space-y-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.02em] text-[#09090B]">
              Terms of Service
            </h1>
            <p className="mt-2 text-xs text-[#71717A]">Effective Date: December 27, 2026</p>
          </div>

          <p className="text-sm leading-relaxed text-[#52525B]">
            By creating an agency workspace or accessing a white-labeled client portal on Nodly, you
            agree to the operational terms below.
          </p>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">1. Workspace Ownership &amp; Plans</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Each agency owner retains full ownership of all uploaded creative deliverables, client
              directories, and billing records. Plan tiers (<code className="font-mono text-xs">SOLO</code>,{" "}
              <code className="font-mono text-xs">TEAM</code>,{" "}
              <code className="font-mono text-xs">AGENCY</code>) govern active seats, projects,
              clients, and custom domain eligibility.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">2. Deliverable Sign-Offs &amp; Revision Limits</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              When a client approves a deliverable (&ldquo;Give the Nod&rdquo;), the deliverable is
              permanently locked and timestamped in the workspace audit trail. Revision requests are
              subject to the project&apos;s agreed revision cap configured by the agency.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">3. Billing &amp; Manual Transfer Verification</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Agencies are solely responsible for maintaining accurate bKash, Nagad, Bank Transfer,
              and Stripe settlement details. Nodly provides workflow tooling and PDF receipts and
              does not act as a bank or escrow agent for local manual transfers.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">4. Acceptable Use &amp; Suspension</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Platform administrators may suspend workspaces involved in abuse, fraud, or unlawful
              content while preserving audit records for compliance review.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
