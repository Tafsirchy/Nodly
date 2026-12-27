import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { createStripeCheckout } from "@/modules/invoices";

const paramsSchema = z.object({
  id: z.string().min(1),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 20,
    windowSec: 60,
    keyPrefix: "invoices:checkout",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const session = await createStripeCheckout(ctx, id);
    return NextResponse.json({ data: session }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
