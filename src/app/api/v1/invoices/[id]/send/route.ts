import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { sendDraftInvoice } from "@/modules/invoices";

const paramsSchema = z.object({ id: z.string().min(1) });

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "invoices:send",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const updated = await sendDraftInvoice(ctx, id);
    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
