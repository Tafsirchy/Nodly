"use client";

import * as React from "react";
import { CheckCircle2, CreditCard, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SandboxCheckoutClient({
  invoiceId,
  formattedAmount,
  payload,
  signature,
}: {
  invoiceId: string;
  formattedAmount: string;
  payload: string;
  signature: string;
}) {
  const router = useRouter();
  const [paying, setPaying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCompleteSandboxPayment() {
    setPaying(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/webhooks/stripe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "stripe-signature": signature,
        },
        body: payload,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Webhook verification failed.");
        return;
      }
      router.push("/portal?payment=success");
      router.refresh();
    } catch {
      setError("Network error completing sandbox checkout.");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-12">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#B45309]">
              PAYMENT_DRIVER=sandbox
            </span>
            <CreditCard className="h-4 w-4 text-[#52525B]" />
          </div>
          <CardTitle className="mt-3 text-xl">Simulated Stripe Checkout</CardTitle>
          <CardDescription>
            Test end-to-end HMAC webhook verification and automatic PDF receipt generation without
            charging a real card.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
            <p className="text-xs text-[#52525B]">Amount Due</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-[#09090B]">
              {formattedAmount}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#A1A1AA]">Invoice ID: {invoiceId}</p>
          </div>

          {error && (
            <p className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]">
              {error}
            </p>
          )}

          <Button
            variant="accent"
            className="w-full"
            loading={paying}
            onClick={handleCompleteSandboxPayment}
          >
            <CheckCircle2 className="mr-1.5 h-4 w-4" />
            Complete Sandbox Payment ({formattedAmount})
          </Button>

          <div className="flex items-center justify-between text-xs text-[#52525B]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
              Signed webhook dispatch
            </span>
            <Link href="/portal" className="hover:underline">
              Cancel &amp; return
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
