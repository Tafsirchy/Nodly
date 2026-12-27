import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { removeWorkspaceMember, updateWorkspaceMemberRole } from "@/modules/workspace";

const paramsSchema = z.object({ id: z.string().min(1) });
const patchSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "workspace:members:patch",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = patchSchema.parse(body);
    const updated = await updateWorkspaceMemberRole(ctx, id, parsed.role);
    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 20,
    windowSec: 60,
    keyPrefix: "workspace:members:delete",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    await removeWorkspaceMember(ctx, id);
    return NextResponse.json({ ok: true }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
