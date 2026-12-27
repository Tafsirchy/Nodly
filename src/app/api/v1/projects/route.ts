import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { paginateSlice, parsePaginationQuery } from "@/lib/pagination";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth, requireWorkspaceRole } from "@/lib/rbac";
import { createProject, listProjects } from "@/modules/projects";

const projectModeEnum = z.enum(["WEB", "DESIGN", "RETAINER"]);
const projectStatusEnum = z.enum(["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"]);

const listQuerySchema = z.object({
  status: projectStatusEnum.optional(),
  mode: projectModeEnum.optional(),
  clientId: z.string().min(1).optional(),
});

const createProjectSchema = z.object({
  clientId: z.string().min(1, "clientId is required"),
  title: z.string().trim().min(1, "Project title is required").max(160),
  description: z.string().trim().max(4000).nullable().optional(),
  mode: projectModeEnum.default("DESIGN"),
  maxRevisions: z.coerce.number().int().min(1).max(50).default(3),
  stagingUrl: z.string().trim().url().or(z.literal("")).nullable().optional(),
  retainerHours: z.coerce.number().int().min(1).max(1000).nullable().optional(),
  dueDate: z.string().nullable().optional(),
});

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "projects:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const sp = req.nextUrl.searchParams;
    const filters = listQuerySchema.parse({
      status: sp.get("status") ?? undefined,
      mode: sp.get("mode") ?? undefined,
      clientId: sp.get("clientId") ?? undefined,
    });

    const projects = await listProjects(ctx, filters);
    const pg = parsePaginationQuery(sp, 12, 100);
    if (pg.requested) {
      const sliced = paginateSlice(projects, pg.page, pg.pageSize);
      return NextResponse.json(
        { data: sliced.items, meta: sliced.meta },
        { status: 200, headers: rl.headers }
      );
    }
    return NextResponse.json({ data: projects }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "projects:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const body: unknown = await req.json();
    const parsed = createProjectSchema.parse(body);

    const project = await createProject(ctx, {
      ...parsed,
      stagingUrl: parsed.stagingUrl === "" ? null : parsed.stagingUrl,
    });

    return NextResponse.json({ data: project }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
