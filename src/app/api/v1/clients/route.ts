import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { paginateSlice, parsePaginationQuery } from "@/lib/pagination";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { createClient, listClients } from "@/modules/clients";

const createClientSchema = z.object({
  name: z.string().trim().min(1, "Client name is required").max(120),
  email: z.string().trim().email("Valid email address is required").max(200),
  companyName: z.string().trim().max(140).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "clients:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const clients = await listClients(ctx);
    const pg = parsePaginationQuery(req.nextUrl.searchParams, 12, 100);
    if (pg.requested) {
      const sliced = paginateSlice(clients, pg.page, pg.pageSize);
      return NextResponse.json(
        { data: sliced.items, meta: sliced.meta },
        { status: 200, headers: rl.headers }
      );
    }
    return NextResponse.json({ data: clients }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "clients:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const body: unknown = await req.json();
    const parsed = createClientSchema.parse(body);
    const client = await createClient(ctx, parsed);
    return NextResponse.json({ data: client }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
