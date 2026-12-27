import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPaymentAdapter } from "@/lib/adapters/payment";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/rbac";
import { markInvoicePaidFromWebhook } from "@/modules/invoices";

const stripeWebhookEventSchema = z.object({
  type: z.string().min(1),
  invoiceId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
  data: z
    .object({
      object: z
        .object({
          id: z.string().optional(),
          metadata: z
            .object({
              invoiceId: z.string().optional(),
            })
            .optional(),
        })
        .optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 120,
    windowSec: 60,
    keyPrefix: "webhooks:stripe",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("stripe-signature") ??
      req.headers.get("x-sandbox-signature") ??
      "";

    if (!signature) {
      return NextResponse.json(
        { error: "Missing webhook signature header" },
        { status: 401, headers: rl.headers }
      );
    }

    const payment = getPaymentAdapter();
    const verified = await payment.verifyWebhookSignature(rawBody, signature);
    if (!verified) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401, headers: rl.headers }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      throw new Error("BAD_REQUEST: Invalid JSON webhook payload");
    }

    const event = stripeWebhookEventSchema.parse(parsedJson);

    if (event.type === "checkout.session.completed") {
      const invoiceId =
        event.data?.object?.metadata?.invoiceId ?? event.invoiceId;
      const sessionId = event.data?.object?.id ?? event.sessionId ?? null;

      if (!invoiceId) {
        throw new Error("BAD_REQUEST: Missing invoiceId in webhook event metadata");
      }

      const invoice = await markInvoicePaidFromWebhook(invoiceId, sessionId);
      return NextResponse.json(
        {
          received: true,
          invoiceId: invoice.id,
          status: invoice.status,
          alreadyPaid: invoice.alreadyPaid,
        },
        { status: 200, headers: rl.headers }
      );
    }

    return NextResponse.json(
      { received: true, ignored: true, eventType: event.type },
      { status: 200, headers: rl.headers }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
