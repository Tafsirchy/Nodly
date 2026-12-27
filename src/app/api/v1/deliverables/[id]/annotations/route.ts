import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { createAnnotation } from "@/modules/deliverables";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const createAnnotationSchema = z.object({
  versionId: z.string().min(1).optional(),
  xPercent: z.coerce.number().min(0).max(100),
  yPercent: z.coerce.number().min(0).max(100),
  content: z.string().trim().min(1, "Annotation note is required").max(2000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "annotations:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = createAnnotationSchema.parse(body);

    const annotation = await createAnnotation(ctx, id, parsed);
    return NextResponse.json({ data: annotation }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
