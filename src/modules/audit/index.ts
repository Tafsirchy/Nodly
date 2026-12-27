import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { type AuthContext, assertTenantAccess } from "@/lib/rbac";

export interface LogActivityInput {
  workspaceId: string;
  projectId?: string | null;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

export interface ListActivityFilters {
  projectId?: string;
  entityType?: string;
  action?: string;
  page?: number;
  pageSize?: number;
}

/**
 * Append-only audit log writer.
 * ActivityEvent records are strictly immutable — never update or delete them.
 */
export async function logActivity(params: LogActivityInput) {
  return db.activityEvent.create({
    data: {
      workspaceId: params.workspaceId,
      projectId: params.projectId ?? null,
      actorId: params.actorId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata,
    },
  });
}

/**
 * Paginated, workspace-scoped immutable audit log reader.
 * Enforces strict multi-tenancy and CLIENT role isolation (clients only see
 * non-internal events belonging to their own assigned projects).
 */
export async function listActivityEvents(
  ctx: AuthContext,
  filters: ListActivityFilters = {}
) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const skip = (page - 1) * pageSize;

  if (filters.projectId) {
    const project = await db.project.findUnique({
      where: { id: filters.projectId },
      select: { id: true, workspaceId: true, clientId: true },
    });
    if (!project) {
      throw new Error("NOT_FOUND: Project not found");
    }
    assertTenantAccess(ctx, project.workspaceId, project.clientId);
  }

  const where: Prisma.ActivityEventWhereInput = {
    workspaceId: ctx.workspace.id,
  };

  if (filters.projectId) {
    where.projectId = filters.projectId;
  }
  if (filters.entityType) {
    where.entityType = filters.entityType;
  }
  if (filters.action) {
    where.action = filters.action;
  }

  if (ctx.role === "CLIENT") {
    if (!ctx.clientId) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
      };
    }
    where.project = {
      workspaceId: ctx.workspace.id,
      clientId: ctx.clientId,
    };
    where.NOT = {
      action: { in: ["INTERNAL_COMMENT_ADDED", "WORKSPACE_SETTINGS_UPDATED", "CLIENT_CREATED"] },
    };
  }

  const [items, total] = await Promise.all([
    db.activityEvent.findMany({
      where,
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
        project: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    db.activityEvent.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
