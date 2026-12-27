import crypto from "node:crypto";
import { getAuthSecret, getEnv } from "@/lib/env";
import type { CheckoutSessionResult, PaymentAdapter } from "./interface";

export class SandboxPaymentDriver implements PaymentAdapter {
  async createCheckoutSession(
    invoiceId: string,
    amount: number,
    currency: string
  ): Promise<CheckoutSessionResult> {
    const base = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const sessionId = `cs_sandbox_${crypto.randomBytes(8).toString("hex")}`;
    const qs = new URLSearchParams({
      invoiceId,
      sessionId,
      amount: String(amount),
      currency,
    });
    return {
      checkoutUrl: `${base}/portal/checkout/sandbox?${qs.toString()}`,
      sessionId,
    };
  }

  async verifyWebhookSignature(payload: string, signature: string): Promise<boolean> {
    const expected = crypto
      .createHmac("sha256", getAuthSecret())
      .update(payload)
      .digest("hex");
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
}
