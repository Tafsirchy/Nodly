import crypto from "node:crypto";
import { redirect } from "next/navigation";
import { getAuthSecret } from "@/lib/env";
import { requirePageAuth } from "@/lib/rbac";
import { formatCurrency } from "@/lib/utils";
import { SandboxCheckoutClient } from "./sandbox-checkout-client";

export const dynamic = "force-dynamic";

export default async function SandboxCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{
    invoiceId?: string;
    sessionId?: string;
    amount?: string;
    currency?: string;
  }>;
}) {
  await requirePageAuth("any");
  const sp = await searchParams;
  if (!sp.invoiceId) {
    redirect("/portal");
  }

  const payload = JSON.stringify({
    type: "checkout.session.completed",
    data: {
      object: {
        id: sp.sessionId || `cs_sandbox_${Date.now()}`,
        metadata: { invoiceId: sp.invoiceId },
      },
    },
  });

  const signature = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("hex");

  return (
    <SandboxCheckoutClient
      invoiceId={sp.invoiceId}
      formattedAmount={formatCurrency(Number(sp.amount || 0), sp.currency || "USD")}
      payload={payload}
      signature={signature}
    />
  );
}
