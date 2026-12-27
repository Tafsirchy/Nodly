import { NextRequest, NextResponse } from "next/server";
import { paginateSlice, parsePaginationQuery } from "@/lib/pagination";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireSuperAdmin } from "@/lib/rbac";
import { listAllUsers } from "@/modules/admin";

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "admin:users:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireSuperAdmin(req.headers);
    const users = await listAllUsers(ctx);
    const pg = parsePaginationQuery(req.nextUrl.searchParams, 15, 100);
    if (pg.requested) {
      const sliced = paginateSlice(users, pg.page, pg.pageSize);
      return NextResponse.json(
        { data: sliced.items, meta: sliced.meta },
        { status: 200, headers: rl.headers }
      );
    }
    return NextResponse.json({ data: users }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
