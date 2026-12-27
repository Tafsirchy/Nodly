import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { ADMIN_INSPECT_COOKIE, handleApiError, requireSuperAdmin } from "@/lib/rbac";

const switchSchema = z.object({
  workspaceId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "admin:switch-workspace",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    await requireSuperAdmin(req.headers);
    const body: unknown = await req.json();
    const { workspaceId } = switchSchema.parse(body);

    const workspace = await db.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, slug: true },
    });
    if (!workspace) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    const res = NextResponse.json(
      { ok: true, workspace, redirectTo: "/dashboard" },
      { status: 200, headers: rl.headers }
    );
    res.cookies.set(ADMIN_INSPECT_COOKIE, workspace.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 4,
    });
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "admin:switch-workspace:clear",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    await requireSuperAdmin(req.headers);
    const res = NextResponse.json(
      { ok: true, redirectTo: "/admin" },
      { status: 200, headers: rl.headers }
    );
    res.cookies.delete(ADMIN_INSPECT_COOKIE);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
