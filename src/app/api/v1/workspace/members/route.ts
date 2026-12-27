import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { inviteWorkspaceMember, listWorkspaceMembers } from "@/modules/workspace";

const inviteSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Valid email required"),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
  password: z.string().min(6).max(100).optional(),
});

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "workspace:members:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const members = await listWorkspaceMembers(ctx);
    return NextResponse.json({ data: members }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 20,
    windowSec: 60,
    keyPrefix: "workspace:members:invite",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN"], req.headers);
    const body: unknown = await req.json();
    const parsed = inviteSchema.parse(body);
    const member = await inviteWorkspaceMember(ctx, parsed);
    return NextResponse.json({ data: member }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
