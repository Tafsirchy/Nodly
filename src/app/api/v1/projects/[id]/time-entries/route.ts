import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth, requireWorkspaceRole } from "@/lib/rbac";
import { createTimeEntry, listTimeEntries } from "@/modules/projects";

const paramsSchema = z.object({ id: z.string().min(1) });

const createTimeEntrySchema = z.object({
  hours: z.coerce.number().positive("Hours must be greater than 0").max(200),
  description: z.string().trim().min(2, "Work description is required").max(500),
  loggedDate: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "time-entries:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const entries = await listTimeEntries(ctx, id);
    return NextResponse.json({ data: entries }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "time-entries:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = createTimeEntrySchema.parse(body);
    const entry = await createTimeEntry(ctx, id, parsed);
    return NextResponse.json({ data: entry }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
