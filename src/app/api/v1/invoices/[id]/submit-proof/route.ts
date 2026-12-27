import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { submitBdManualProof } from "@/modules/invoices";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const submitProofSchema = z.object({
  paymentMethod: z.enum(["BKASH", "NAGAD", "BANK_TRANSFER"]),
  trxId: z.string().trim().min(1, "Transaction ID is required").max(60),
  proofFileKey: z.string().trim().min(1).max(500).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 20,
    windowSec: 60,
    keyPrefix: "invoices:submit-proof",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = submitProofSchema.parse(body);

    const updated = await submitBdManualProof(ctx, id, parsed);
    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
