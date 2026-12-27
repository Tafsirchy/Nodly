import type {
  CommentVisibility,
  MilestoneStatus,
  Prisma,
  ProjectMode,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import { bdManualPaymentDriver } from "@/lib/adapters/payment";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { db } from "@/lib/db";
import { assertWorkspaceQuota } from "@/lib/plans";
import {
  type AuthContext,
  AuthError,
  assertTenantAccess,
  isAgencyRole,
} from "@/lib/rbac";
import { toEmbedIframeSrc } from "@/lib/security";
import { logActivity } from "@/modules/audit";
import { notifyClientCommentAdded } from "@/modules/notifications";

export interface ListProjectsFilters {
  status?: ProjectStatus;
  mode?: ProjectMode;
  clientId?: string;
}

export interface CreateProjectInput {
  clientId: string;
  title: string;
  description?: string | null;
  mode?: ProjectMode;
  maxRevisions?: number;
  stagingUrl?: string | null;
  retainerHours?: number | null;
  dueDate?: Date | string | null;
}

export interface UpdateProjectInput {
  title?: string;
  description?: string | null;
  mode?: ProjectMode;
  status?: ProjectStatus;
  maxRevisions?: number;
  stagingUrl?: string | null;
  retainerHours?: number | null;
  dueDate?: Date | string | null;
}

export interface CreateMilestoneInput {
  title: string;
  order?: number;
  dueDate?: Date | string | null;
  status?: MilestoneStatus;
}

export interface UpdateMilestoneInput {
  title?: string;
  order?: number;
  dueDate?: Date | string | null;
  status?: MilestoneStatus;
}

export interface CreateTaskInput {
  milestoneId: string;
  title: string;
  assigneeId?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: Date | string | null;
}

export interface UpdateTaskInput {
  title?: string;
  assigneeId?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: Date | string | null;
}

export interface CreateCommentInput {
  body: string;
  visibility?: CommentVisibility;
  deliverableId?: string | null;
}

function parseOptionalDate(val: Date | string | null | undefined): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw new Error("BAD_REQUEST: Invalid date format");
  }
  return d;
}

export async function listProjects(ctx: AuthContext, filters: ListProjectsFilters = {}) {
  const where: Prisma.ProjectWhereInput = {
    workspaceId: ctx.workspace.id,
  };

  if (ctx.role === "CLIENT") {
    if (!ctx.clientId) return [];
    where.clientId = ctx.clientId;
  } else if (filters.clientId) {
    where.clientId = filters.clientId;
  }

  if (filters.status) where.status = filters.status;
  if (filters.mode) where.mode = filters.mode;

  const projects = await db.project.findMany({
    where,
    include: {
      client: {
        select: { id: true, name: true, companyName: true, email: true },
      },
      milestones: {
        select: { id: true, status: true },
      },
      deliverables: {
        select: { id: true, status: true },
      },
      _count: {
        select: {
          milestones: true,
          deliverables: true,
          invoices: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return projects.map((p) => {
    const completedMilestones = p.milestones.filter((m) => m.status === "COMPLETED").length;
    const inReviewDeliverables = p.deliverables.filter((d) => d.status === "IN_REVIEW").length;
    const approvedDeliverables = p.deliverables.filter((d) => d.status === "APPROVED").length;
    return {
      id: p.id,
      workspaceId: p.workspaceId,
      clientId: p.clientId,
      title: p.title,
      description: p.description,
      mode: p.mode,
      status: p.status,
      maxRevisions: p.maxRevisions,
      usedRevisions: p.usedRevisions,
      stagingUrl: p.stagingUrl,
      retainerHours: p.retainerHours,
      dueDate: p.dueDate,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      client: p.client,
      milestonesCompleted: completedMilestones,
      milestonesTotal: p.milestones.length,
      inReviewDeliverables,
      approvedDeliverables,
      _count: p._count,
    };
  });
}

export async function getProjectDetail(ctx: AuthContext, projectId: string) {
  // Parallelize project fetch + agency member roster to eliminate sequential DB waterfall
  const [project, agencyMembers] = await Promise.all([
    db.project.findUnique({
      where: { id: projectId },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            companyName: true,
            email: true,
            phone: true,
            portalToken: true,
          },
        },
        milestones: {
          orderBy: [{ order: "asc" }, { createdAt: "asc" }],
          include: {
            tasks: {
              orderBy: { createdAt: "asc" },
              include: {
                assignee: {
                  select: { id: true, name: true, email: true, avatarUrl: true },
                },
              },
            },
          },
        },
        deliverables: {
          orderBy: { createdAt: "desc" },
          include: {
            versions: {
              orderBy: { versionNumber: "desc" },
              include: {
                uploadedBy: {
                  select: { id: true, name: true, email: true, avatarUrl: true },
                },
                annotations: {
                  orderBy: { createdAt: "asc" },
                  include: {
                    author: {
                      select: { id: true, name: true, email: true, avatarUrl: true },
                    },
                  },
                },
              },
            },
            approvals: {
              orderBy: { createdAt: "desc" },
              include: {
                reviewer: {
                  select: { id: true, name: true, email: true, avatarUrl: true },
                },
                version: {
                  select: { id: true, versionNumber: true },
                },
              },
            },
          },
        },
        comments: {
          where: ctx.role === "CLIENT" ? { visibility: "CLIENT" } : undefined,
          orderBy: { createdAt: "asc" },
          include: {
            author: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
        },
        invoices: {
          orderBy: { createdAt: "desc" },
        },
        timeEntries: {
          orderBy: { loggedDate: "desc" },
          include: {
            user: {
              select: { id: true, name: true, avatarUrl: true },
            },
          },
        },
      },
    }),
    isAgencyRole(ctx.role)
      ? db.workspaceMember.findMany({
          where: {
            workspaceId: ctx.workspace.id,
            role: { in: ["OWNER", "ADMIN", "MEMBER"] },
          },
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
  ]);

  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const storage = getStorageAdapter();
  const now = Date.now();
  const bdAllInstructions = bdManualPaymentDriver.getAllInstructions(
    ctx.workspace.paymentSettings
  );

  // Parallelize presigned URL generation across deliverables & invoice proofs
  const [deliverablesWithSignedUrls, invoicesWithSignedUrls] = await Promise.all([
    Promise.all(
      project.deliverables.map(async (deliverable) => {
        const versionsWithUrls = await Promise.all(
          deliverable.versions.map(async (version) => {
            const signedUrl =
              deliverable.type === "FILE"
                ? await storage.getDownloadSignedUrl(version.fileKey)
                : version.fileKey;
            const embedSrc =
              deliverable.type === "EMBED_LINK" ? toEmbedIframeSrc(version.fileKey) : null;
            return {
              ...version,
              signedUrl,
              downloadUrl: signedUrl,
              embedSrc,
            };
          })
        );

        return {
          ...deliverable,
          versions: versionsWithUrls,
        };
      })
    ),
    Promise.all(
      project.invoices.map(async (invoice) => {
        const proofSignedUrl = invoice.proofFileKey
          ? await storage.getDownloadSignedUrl(invoice.proofFileKey)
          : null;
        const bdInstructions = bdManualPaymentDriver.isManualMethod(invoice.paymentMethod)
          ? bdManualPaymentDriver.getInstructions(
              invoice.paymentMethod,
              ctx.workspace.paymentSettings
            )
          : null;
        const effectiveStatus =
          invoice.status === "SENT" && invoice.dueDate.getTime() < now
            ? ("OVERDUE" as const)
            : invoice.status;
        return {
          ...invoice,
          status: effectiveStatus,
          amount: Number(invoice.amount),
          proofSignedUrl,
          bdInstructions,
        };
      })
    ),
  ]);

  const timeEntriesFormatted = project.timeEntries.map((te) => ({
    ...te,
    hours: Number(te.hours),
  }));
  const loggedHoursTotal = timeEntriesFormatted.reduce((acc, t) => acc + t.hours, 0);

  return {
    ...project,
    deliverables: deliverablesWithSignedUrls,
    invoices: invoicesWithSignedUrls,
    timeEntries: timeEntriesFormatted,
    loggedHoursTotal,
    bdPaymentInstructions: bdAllInstructions,
    agencyMembers: agencyMembers.map((m) => m.user),
  };
}

export async function createProject(ctx: AuthContext, input: CreateProjectInput) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  await assertWorkspaceQuota(ctx.workspace.id, "projects");

  const client = await db.client.findUnique({
    where: { id: input.clientId },
    select: { id: true, workspaceId: true, name: true },
  });

  if (!client) {
    throw new Error("NOT_FOUND: Client not found");
  }

  assertTenantAccess(ctx, client.workspaceId);

  const project = await db.project.create({
    data: {
      workspaceId: ctx.workspace.id,
      clientId: client.id,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      mode: input.mode ?? "DESIGN",
      maxRevisions: input.maxRevisions ?? 3,
      stagingUrl: input.stagingUrl?.trim() || null,
      retainerHours: input.retainerHours ?? null,
      dueDate: parseOptionalDate(input.dueDate) ?? null,
    },
    include: {
      client: {
        select: { id: true, name: true, companyName: true, email: true },
      },
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: project.id,
    actorId: ctx.user.id,
    action: "PROJECT_CREATED",
    entityType: "Project",
    entityId: project.id,
    metadata: {
      title: project.title,
      mode: project.mode,
      clientName: client.name,
    },
  });

  return project;
}

export async function updateProject(
  ctx: AuthContext,
  projectId: string,
  input: UpdateProjectInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const existing = await db.project.findUnique({
    where: { id: projectId },
    select: { id: true, workspaceId: true, clientId: true, usedRevisions: true },
  });

  if (!existing) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, existing.workspaceId, existing.clientId);

  if (input.maxRevisions !== undefined && input.maxRevisions < existing.usedRevisions) {
    throw new Error(
      `BAD_REQUEST: maxRevisions cannot be lower than currently used revisions (${existing.usedRevisions})`
    );
  }

  const updated = await db.project.update({
    where: { id: projectId },
    data: {
      title: input.title !== undefined ? input.title.trim() : undefined,
      description: input.description !== undefined ? input.description?.trim() || null : undefined,
      mode: input.mode,
      status: input.status,
      maxRevisions: input.maxRevisions,
      stagingUrl: input.stagingUrl !== undefined ? input.stagingUrl?.trim() || null : undefined,
      retainerHours: input.retainerHours,
      dueDate: parseOptionalDate(input.dueDate),
    },
    include: {
      client: {
        select: { id: true, name: true, companyName: true, email: true },
      },
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: updated.id,
    actorId: ctx.user.id,
    action: "PROJECT_UPDATED",
    entityType: "Project",
    entityId: updated.id,
    metadata: {
      title: updated.title,
      status: updated.status,
      mode: updated.mode,
      maxRevisions: updated.maxRevisions,
    },
  });

  return updated;
}

export async function createMilestone(
  ctx: AuthContext,
  projectId: string,
  input: CreateMilestoneInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { id: true, workspaceId: true, clientId: true },
  });

  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const nextOrder =
    input.order ??
    (await db.milestone.count({ where: { projectId: project.id } })) + 1;

  const milestone = await db.milestone.create({
    data: {
      projectId: project.id,
      title: input.title.trim(),
      order: nextOrder,
      status: input.status ?? "PENDING",
      dueDate: parseOptionalDate(input.dueDate) ?? null,
    },
    include: { tasks: true },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: project.id,
    actorId: ctx.user.id,
    action: "MILESTONE_CREATED",
    entityType: "Milestone",
    entityId: milestone.id,
    metadata: { title: milestone.title, order: milestone.order },
  });

  return milestone;
}

export async function updateMilestone(
  ctx: AuthContext,
  milestoneId: string,
  input: UpdateMilestoneInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const existing = await db.milestone.findUnique({
    where: { id: milestoneId },
    include: {
      project: { select: { id: true, workspaceId: true, clientId: true } },
    },
  });

  if (!existing) {
    throw new Error("NOT_FOUND: Milestone not found");
  }

  assertTenantAccess(ctx, existing.project.workspaceId, existing.project.clientId);

  const updated = await db.milestone.update({
    where: { id: milestoneId },
    data: {
      title: input.title !== undefined ? input.title.trim() : undefined,
      order: input.order,
      status: input.status,
      dueDate: parseOptionalDate(input.dueDate),
    },
    include: { tasks: true },
  });

  const action =
    input.status === "COMPLETED" && existing.status !== "COMPLETED"
      ? "MILESTONE_COMPLETED"
      : "MILESTONE_UPDATED";

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: existing.project.id,
    actorId: ctx.user.id,
    action,
    entityType: "Milestone",
    entityId: updated.id,
    metadata: { title: updated.title, status: updated.status },
  });

  return updated;
}

export async function createTask(
  ctx: AuthContext,
  projectId: string,
  input: CreateTaskInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { id: true, workspaceId: true, clientId: true },
  });

  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const milestone = await db.milestone.findUnique({
    where: { id: input.milestoneId },
    select: { id: true, projectId: true },
  });

  if (!milestone || milestone.projectId !== project.id) {
    throw new Error("BAD_REQUEST: Milestone does not belong to this project");
  }

  if (input.assigneeId) {
    const member = await db.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: ctx.workspace.id,
          userId: input.assigneeId,
        },
      },
      select: { id: true },
    });
    if (!member) {
      throw new Error("BAD_REQUEST: Assignee must be a member of this workspace");
    }
  }

  const task = await db.task.create({
    data: {
      milestoneId: milestone.id,
      assigneeId: input.assigneeId ?? null,
      title: input.title.trim(),
      priority: input.priority ?? "MEDIUM",
      status: input.status ?? "TODO",
      dueDate: parseOptionalDate(input.dueDate) ?? null,
    },
    include: {
      assignee: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: project.id,
    actorId: ctx.user.id,
    action: "TASK_CREATED",
    entityType: "Task",
    entityId: task.id,
    metadata: { title: task.title, priority: task.priority, milestoneId: milestone.id },
  });

  return task;
}

export async function updateTask(
  ctx: AuthContext,
  taskId: string,
  input: UpdateTaskInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const existing = await db.task.findUnique({
    where: { id: taskId },
    include: {
      milestone: {
        include: {
          project: { select: { id: true, workspaceId: true, clientId: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new Error("NOT_FOUND: Task not found");
  }

  assertTenantAccess(
    ctx,
    existing.milestone.project.workspaceId,
    existing.milestone.project.clientId
  );

  if (input.assigneeId) {
    const member = await db.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: ctx.workspace.id,
          userId: input.assigneeId,
        },
      },
      select: { id: true },
    });
    if (!member) {
      throw new Error("BAD_REQUEST: Assignee must be a member of this workspace");
    }
  }

  const updated = await db.task.update({
    where: { id: taskId },
    data: {
      title: input.title !== undefined ? input.title.trim() : undefined,
      assigneeId: input.assigneeId,
      priority: input.priority,
      status: input.status,
      dueDate: parseOptionalDate(input.dueDate),
    },
    include: {
      assignee: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  const action =
    input.status === "DONE" && existing.status !== "DONE"
      ? "TASK_COMPLETED"
      : "TASK_UPDATED";

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: existing.milestone.project.id,
    actorId: ctx.user.id,
    action,
    entityType: "Task",
    entityId: updated.id,
    metadata: { title: updated.title, status: updated.status, priority: updated.priority },
  });

  return updated;
}

export async function createComment(
  ctx: AuthContext,
  projectId: string,
  input: CreateCommentInput
) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      title: true,
      workspaceId: true,
      clientId: true,
      client: { select: { userId: true, email: true } },
    },
  });

  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const requestedVisibility: CommentVisibility = input.visibility ?? "CLIENT";
  if (ctx.role === "CLIENT" && requestedVisibility === "INTERNAL") {
    throw new AuthError(
      "Forbidden: clients cannot post internal team comments",
      403,
      "FORBIDDEN"
    );
  }

  if (input.deliverableId) {
    const deliverable = await db.deliverable.findUnique({
      where: { id: input.deliverableId },
      select: { id: true, projectId: true },
    });
    if (!deliverable || deliverable.projectId !== project.id) {
      throw new Error("BAD_REQUEST: Deliverable does not belong to this project");
    }
  }

  const visibility: CommentVisibility =
    ctx.role === "CLIENT" ? "CLIENT" : requestedVisibility;

  const comment = await db.comment.create({
    data: {
      projectId: project.id,
      deliverableId: input.deliverableId ?? null,
      authorId: ctx.user.id,
      body: input.body.trim(),
      visibility,
    },
    include: {
      author: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: project.id,
    actorId: ctx.user.id,
    action: visibility === "INTERNAL" ? "INTERNAL_COMMENT_ADDED" : "COMMENT_ADDED",
    entityType: "Comment",
    entityId: comment.id,
    metadata: {
      visibility,
      deliverableId: comment.deliverableId,
      excerpt: comment.body.slice(0, 120),
    },
  });

  void notifyClientCommentAdded({
    workspaceId: ctx.workspace.id,
    projectId: project.id,
    projectTitle: project.title,
    authorId: ctx.user.id,
    authorName: ctx.user.name,
    authorIsClient: ctx.role === "CLIENT",
    visibility,
    clientUserId: project.client?.userId,
    clientEmail: project.client?.email,
    body: comment.body,
  });

  return comment;
}

export interface CreateTimeEntryInput {
  hours: number;
  description: string;
  loggedDate?: string | Date;
}

export async function listTimeEntries(ctx: AuthContext, projectId: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { id: true, workspaceId: true, clientId: true },
  });
  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }
  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const entries = await db.timeEntry.findMany({
    where: { projectId: project.id },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
    },
    orderBy: { loggedDate: "desc" },
  });

  return entries.map((e) => ({ ...e, hours: Number(e.hours) }));
}

export async function createTimeEntry(
  ctx: AuthContext,
  projectId: string,
  input: CreateTimeEntryInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: only agency team can log retainer hours", 403, "FORBIDDEN");
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { id: true, workspaceId: true, clientId: true, title: true },
  });
  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }
  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const loggedDate = input.loggedDate ? new Date(input.loggedDate) : new Date();
  if (Number.isNaN(loggedDate.getTime())) {
    throw new Error("BAD_REQUEST: Invalid loggedDate");
  }

  const created = await db.timeEntry.create({
    data: {
      projectId: project.id,
      userId: ctx.user.id,
      hours: input.hours,
      description: input.description.trim(),
      loggedDate,
    },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: project.id,
    actorId: ctx.user.id,
    action: "TIME_ENTRY_LOGGED",
    entityType: "TimeEntry",
    entityId: created.id,
    metadata: {
      hours: Number(created.hours),
      description: created.description.slice(0, 120),
    },
  });

  return { ...created, hours: Number(created.hours) };
}
