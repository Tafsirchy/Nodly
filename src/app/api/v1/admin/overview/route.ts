import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireSuperAdmin } from "@/lib/rbac";
import { getPlatformOverview } from "@/modules/admin";

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "admin:overview",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireSuperAdmin(req.headers);
    const data = await getPlatformOverview(ctx);
    return NextResponse.json({ data }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
