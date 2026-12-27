import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { createMilestone } from "@/modules/projects";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const createMilestoneSchema = z.object({
  title: z.string().trim().min(1, "Milestone title is required").max(160),
  order: z.coerce.number().int().min(0).max(500).optional(),
  dueDate: z.string().nullable().optional(),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "milestones:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = createMilestoneSchema.parse(body);

    const milestone = await createMilestone(ctx, id, parsed);
    return NextResponse.json({ data: milestone }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
