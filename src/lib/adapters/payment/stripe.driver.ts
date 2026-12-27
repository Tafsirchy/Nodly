import Stripe from "stripe";
import { getEnv } from "@/lib/env";
import type { CheckoutSessionResult, PaymentAdapter } from "./interface";

export class StripePaymentDriver implements PaymentAdapter {
  private stripe: Stripe;
  private webhookSecret: string;

  constructor() {
    const env = getEnv();
    if (!env.STRIPE_SECRET_KEY) {
      throw new Error("PAYMENT_DRIVER=live requires STRIPE_SECRET_KEY");
    }
    this.stripe = new Stripe(env.STRIPE_SECRET_KEY);
    this.webhookSecret = env.STRIPE_WEBHOOK_SECRET ?? "";
  }

  async createCheckoutSession(
    invoiceId: string,
    amount: number,
    currency: string
  ): Promise<CheckoutSessionResult> {
    const base = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const session = await this.stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: `Invoice #${invoiceId}`,
            },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        },
      ],
      metadata: { invoiceId },
      success_url: `${base}/portal?payment=success&invoiceId=${encodeURIComponent(invoiceId)}`,
      cancel_url: `${base}/portal?payment=cancelled&invoiceId=${encodeURIComponent(invoiceId)}`,
    });

    if (!session.url) {
      throw new Error("Stripe Checkout session did not return a URL");
    }
    return { checkoutUrl: session.url, sessionId: session.id };
  }

  async verifyWebhookSignature(payload: string, signature: string): Promise<boolean> {
    if (!this.webhookSecret) return false;
    try {
      this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
      return true;
    } catch {
      return false;
    }
  }
}
