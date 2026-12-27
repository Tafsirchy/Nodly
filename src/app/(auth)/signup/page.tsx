import type { PlanType } from "@prisma/client";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/rbac";
import { SignupClient } from "./signup-client";

export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const ctx = await getAuthContext().catch(() => null);
  if (ctx) {
    redirect(
      ctx.isSuperAdmin ? "/admin" : ctx.role === "CLIENT" ? "/portal" : "/dashboard"
    );
  }

  const sp = await searchParams;
  const rawPlan = sp.plan?.toUpperCase();
  const initialPlan: PlanType =
    rawPlan === "TEAM" || rawPlan === "AGENCY" || rawPlan === "SOLO"
      ? rawPlan
      : "TEAM";

  return <SignupClient initialPlan={initialPlan} />;
}
