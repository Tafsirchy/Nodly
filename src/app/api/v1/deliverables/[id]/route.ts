import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { updateDeliverableStatus } from "@/modules/deliverables";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const updateDeliverableSchema = z.object({
  status: z.enum(["DRAFT", "IN_REVIEW", "REVISION_REQUESTED", "APPROVED"]),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "deliverables:update",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = updateDeliverableSchema.parse(body);

    const updated = await updateDeliverableStatus(ctx, id, parsed.status, {
      title: parsed.title,
      description: parsed.description,
    });
    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
