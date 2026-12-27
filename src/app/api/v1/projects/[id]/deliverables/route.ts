import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { createOrAddVersion } from "@/modules/deliverables";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const createDeliverableSchema = z.object({
  deliverableId: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  type: z.enum(["FILE", "EMBED_LINK"]).default("FILE"),
  status: z
    .enum(["DRAFT", "IN_REVIEW", "REVISION_REQUESTED", "APPROVED"])
    .optional(),
  fileKey: z.string().trim().min(1, "fileKey or embed URL is required").max(1000),
  fileName: z.string().trim().max(255).nullable().optional(),
  fileSize: z.coerce.number().int().nonnegative().nullable().optional(),
  mimeType: z.string().trim().max(120).nullable().optional(),
  changelog: z.string().trim().max(1000).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "deliverables:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = createDeliverableSchema.parse(body);

    const result = await createOrAddVersion(ctx, id, parsed);
    return NextResponse.json({ data: result }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
