import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { listActivityEvents } from "@/modules/audit";

const activityQuerySchema = z.object({
  projectId: z.string().min(1).optional(),
  entityType: z.string().min(1).max(60).optional(),
  action: z.string().min(1).max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

/**
 * Immutable Audit Log endpoint — READ-ONLY (GET only).
 * Never expose update or delete operations for ActivityEvent.
 */
export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "activity:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const sp = req.nextUrl.searchParams;
    const parsed = activityQuerySchema.parse({
      projectId: sp.get("projectId") ?? undefined,
      entityType: sp.get("entityType") ?? undefined,
      action: sp.get("action") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });

    const result = await listActivityEvents(ctx, parsed);
    return NextResponse.json({ data: result }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
