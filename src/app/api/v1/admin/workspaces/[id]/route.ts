import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireSuperAdmin } from "@/lib/rbac";
import { updateTenantWorkspace } from "@/modules/admin";

const paramsSchema = z.object({ id: z.string().min(1) });

const updateWorkspaceSchema = z.object({
  plan: z.enum(["SOLO", "TEAM", "AGENCY"]).optional(),
  isSuspended: z.boolean().optional(),
  name: z.string().trim().min(2).max(100).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "admin:workspaces:update",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireSuperAdmin(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = updateWorkspaceSchema.parse(body);
    const updated = await updateTenantWorkspace(ctx, id, parsed);
    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
