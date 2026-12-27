import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { submitApproval } from "@/modules/deliverables";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const submitApprovalSchema = z.object({
  decision: z.enum(["APPROVED", "CHANGES_REQUESTED"]),
  reason: z.string().trim().max(2000).nullable().optional(),
  versionId: z.string().min(1).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 20,
    windowSec: 60,
    keyPrefix: "deliverables:approve",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = submitApprovalSchema.parse(body);

    const ipAddress = getClientIp(req);
    const result = await submitApproval(ctx, id, parsed, ipAddress);
    return NextResponse.json({ data: result }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
