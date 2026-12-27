import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { paginateSlice, parsePaginationQuery } from "@/lib/pagination";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireSuperAdmin } from "@/lib/rbac";
import { createTenantWorkspace, getPlatformOverview } from "@/modules/admin";

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(60),
  plan: z.enum(["SOLO", "TEAM", "AGENCY"]).default("TEAM"),
  brandColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  ownerName: z.string().trim().min(2).max(100),
  ownerEmail: z.string().trim().email(),
  ownerPassword: z.string().min(6).max(100),
});

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "admin:workspaces:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireSuperAdmin(req.headers);
    const overview = await getPlatformOverview(ctx);
    const pg = parsePaginationQuery(req.nextUrl.searchParams, 10, 100);
    if (pg.requested) {
      const sliced = paginateSlice(overview.workspaces, pg.page, pg.pageSize);
      return NextResponse.json(
        { data: sliced.items, meta: sliced.meta },
        { status: 200, headers: rl.headers }
      );
    }
    return NextResponse.json({ data: overview.workspaces }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 20,
    windowSec: 60,
    keyPrefix: "admin:workspaces:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireSuperAdmin(req.headers);
    const body: unknown = await req.json();
    const parsed = createWorkspaceSchema.parse(body);
    const workspace = await createTenantWorkspace(ctx, parsed);
    return NextResponse.json({ data: workspace }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
