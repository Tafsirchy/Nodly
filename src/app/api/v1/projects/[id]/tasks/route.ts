import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { createTask } from "@/modules/projects";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const createTaskSchema = z.object({
  milestoneId: z.string().min(1, "milestoneId is required"),
  title: z.string().trim().min(1, "Task title is required").max(200),
  assigneeId: z.string().min(1).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).default("TODO"),
  dueDate: z.string().nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 40,
    windowSec: 60,
    keyPrefix: "tasks:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = createTaskSchema.parse(body);

    const task = await createTask(ctx, id, parsed);
    return NextResponse.json({ data: task }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
