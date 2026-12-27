import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { updateTask } from "@/modules/projects";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  assigneeId: z.string().min(1).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  dueDate: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 50,
    windowSec: 60,
    keyPrefix: "tasks:update",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = updateTaskSchema.parse(body);

    const updated = await updateTask(ctx, id, parsed);
    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
