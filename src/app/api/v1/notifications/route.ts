import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { listUserNotifications } from "@/modules/notifications";

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "notifications:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const limitParam = Number(req.nextUrl.searchParams.get("limit") || 15);
    const pageParam = Number(req.nextUrl.searchParams.get("page") || 1);
    const data = await listUserNotifications(
      ctx,
      Number.isFinite(limitParam) ? limitParam : 15,
      Number.isFinite(pageParam) ? pageParam : 1
    );
    return NextResponse.json({ data }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
