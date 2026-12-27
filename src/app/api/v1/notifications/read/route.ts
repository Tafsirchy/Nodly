import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { markNotificationsRead } from "@/modules/notifications";

const readSchema = z.object({
  id: z.string().min(1).optional(),
});

export async function PATCH(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "notifications:read",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const raw: unknown = await req.json().catch(() => ({}));
    const parsed = readSchema.parse(raw);
    const result = await markNotificationsRead(ctx, parsed.id);
    return NextResponse.json({ data: result }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
