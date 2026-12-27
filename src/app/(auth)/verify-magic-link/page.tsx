import { CheckCircle2, Mail } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function VerifyMagicLinkPage() {
  const ctx = await getAuthContext().catch(() => null);
  if (ctx) {
    redirect(ctx.role === "CLIENT" ? "/portal" : "/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4">
      <div className="w-full max-w-md rounded-xl border border-[#E4E4E7] bg-white p-8 text-center">
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl"
          style={{ backgroundColor: "var(--brand-accent-soft)", color: "var(--brand-accent)" }}
        >
          <Mail className="h-6 w-6" />
        </div>
        <h1 className="mt-5 text-lg font-semibold text-[#09090B]">Check your sign-in link</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
          Click the magic link sent to your email to enter your Nodly workspace without a password.
          Links expire after 30 minutes.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#047857]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Once verified, you will be redirected automatically.</span>
        </div>
        <div className="mt-6">
          <Link
            href="/login"
            className="text-xs font-medium text-[#52525B] underline-offset-4 hover:text-[#09090B] hover:underline"
          >
            ← Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
