import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth, requireWorkspaceRole } from "@/lib/rbac";
import { getProjectDetail, updateProject } from "@/modules/projects";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const updateProjectSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  mode: z.enum(["WEB", "DESIGN", "RETAINER"]).optional(),
  status: z.enum(["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"]).optional(),
  maxRevisions: z.coerce.number().int().min(1).max(50).optional(),
  stagingUrl: z.string().trim().url().or(z.literal("")).nullable().optional(),
  retainerHours: z.coerce.number().int().min(1).max(1000).nullable().optional(),
  dueDate: z.string().nullable().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "projects:detail",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const project = await getProjectDetail(ctx, id);
    return NextResponse.json({ data: project }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "projects:update",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = updateProjectSchema.parse(body);

    const updated = await updateProject(ctx, id, {
      ...parsed,
      stagingUrl: parsed.stagingUrl === "" ? null : parsed.stagingUrl,
    });
    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
