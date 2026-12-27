import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireSuperAdmin } from "@/lib/rbac";
import { updateUserRole } from "@/modules/admin";

const paramsSchema = z.object({ id: z.string().min(1) });

const updateRoleSchema = z.object({
  platformRole: z.enum(["USER", "SUPER_ADMIN"]).optional(),
  membershipId: z.string().min(1).optional(),
  workspaceRole: z.enum(["OWNER", "ADMIN", "MEMBER", "CLIENT"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "admin:users:role",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireSuperAdmin(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = updateRoleSchema.parse(body);
    const result = await updateUserRole(ctx, id, parsed);
    return NextResponse.json({ data: result }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
