import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { createComment } from "@/modules/projects";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(4000),
  visibility: z.enum(["INTERNAL", "CLIENT"]).default("CLIENT"),
  deliverableId: z.string().min(1).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 40,
    windowSec: 60,
    keyPrefix: "comments:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const rawBody: unknown = await req.json();
    const parsed = createCommentSchema.parse(rawBody);

    const comment = await createComment(ctx, id, parsed);
    return NextResponse.json({ data: comment }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
