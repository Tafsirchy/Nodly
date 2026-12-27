import Link from "next/link";

export default function PrivacyPolicyPage() {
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
              Privacy Policy
            </h1>
            <p className="mt-2 text-xs text-[#71717A]">Effective Date: December 27, 2026</p>
          </div>

          <p className="text-sm leading-relaxed text-[#52525B]">
            Nodly is designed from the ground up as a multi-tenant workspace for freelancers,
            digital agencies, and their clients. Protecting tenant boundaries, creative assets, and
            billing records is core to our architecture.
          </p>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">1. Strict Multi-Tenant Data Isolation</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Every client, project, deliverable, annotation, comment, and invoice is scoped to a
              verified workspace identifier from your authenticated BetterAuth session. Internal
              agency comments marked <code className="font-mono text-xs">INTERNAL</code> are
              strictly excluded from client-role queries and API responses.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">2. Deliverables &amp; Payment Proof Storage</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Uploaded design files and Bangladesh local payment proof screenshots (bKash, Nagad,
              Bank Transfer) are transmitted directly to configured object storage via short-lived
              presigned URLs and served exclusively through time-limited signed links.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">3. Authentication &amp; Audit Logs</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              We store only essential identity data (name, email, hashed credentials, and session
              metadata) via BetterAuth. State-changing actions such as deliverable sign-offs and
              invoice verifications are recorded in an immutable, append-only workspace audit log to
              prevent billing disputes.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#E4E4E7] pt-6">
            <h2 className="text-base font-semibold text-[#09090B]">4. Payment Processing</h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Card payments in USD are processed directly by Stripe; Nodly never stores raw credit
              card numbers. For manual BDT transfers, only the submitted transaction ID and proof
              image are stored for agency verification and PDF receipt generation.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
