import { type MemberRole, Prisma } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import crypto from "node:crypto";
import { getEmailAdapter } from "@/lib/adapters/email";
import {
  parseWorkspacePaymentSettings,
  type WorkspacePaymentSettings,
} from "@/lib/adapters/payment/bd-manual.driver";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { assertWorkspaceQuota, PLAN_LIMITS } from "@/lib/plans";
import {
  type AuthContext,
  AuthError,
  invalidateAuthContextCache,
  invalidateWorkspaceAuthCaches,
  isAgencyRole,
} from "@/lib/rbac";
import { deriveBrandPalette, sanitizeBrandColor } from "@/lib/security";
import { logActivity } from "@/modules/audit";
import {
  parseNotificationSettings,
  type WorkspaceNotificationSettings,
} from "@/modules/notifications";

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export interface UpdateWorkspaceSettingsInput {
  name?: string;
  brandColor?: string;
  logoUrl?: string | null;
  customDomain?: string | null;
  paymentSettings?: WorkspacePaymentSettings;
  notificationSettings?: Partial<WorkspaceNotificationSettings>;
}

export interface InviteWorkspaceMemberInput {
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  password?: string;
}

export async function getWorkspaceSettings(ctx: AuthContext) {
  const workspace = await db.workspace.findUnique({
    where: { id: ctx.workspace.id },
    select: {
      id: true,
      name: true,
      slug: true,
      customDomain: true,
      logoUrl: true,
      brandColor: true,
      plan: true,
      paymentSettings: true,
      notificationSettings: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!workspace) {
    throw new Error("NOT_FOUND: Workspace not found");
  }

  const safeColor = sanitizeBrandColor(workspace.brandColor);
  const storage = getStorageAdapter();
  const logoSignedUrl = workspace.logoUrl
    ? await storage.getDownloadSignedUrl(workspace.logoUrl)
    : null;

  return {
    ...workspace,
    brandColor: safeColor,
    palette: deriveBrandPalette(safeColor),
    logoSignedUrl,
    paymentSettings: parseWorkspacePaymentSettings(workspace.paymentSettings),
    notificationSettings: parseNotificationSettings(workspace.notificationSettings),
    planLimits: PLAN_LIMITS[workspace.plan],
  };
}

export async function updateWorkspaceSettings(
  ctx: AuthContext,
  input: UpdateWorkspaceSettingsInput
) {
  if (ctx.role !== "OWNER" && ctx.role !== "ADMIN") {
    throw new AuthError("Forbidden: only OWNER or ADMIN can update workspace settings", 403, "FORBIDDEN");
  }

  const updateData: Prisma.WorkspaceUpdateInput = {};

  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) {
      throw new Error("BAD_REQUEST: Workspace name cannot be empty");
    }
    updateData.name = trimmed;
  }

  if (input.brandColor !== undefined) {
    const trimmed = input.brandColor.trim();
    if (!HEX_COLOR_RE.test(trimmed)) {
      throw new Error("BAD_REQUEST: Brand color must be a valid 6-digit hex code (e.g. #0F766E)");
    }
    updateData.brandColor = sanitizeBrandColor(trimmed);
  }

  if (input.logoUrl !== undefined) {
    const trimmed = input.logoUrl?.trim() || null;
    if (
      trimmed &&
      !trimmed.startsWith(`${ctx.workspace.id}/`) &&
      !trimmed.startsWith("/demo-assets/") &&
      !trimmed.startsWith("https://")
    ) {
      throw new Error("BAD_REQUEST: Invalid logo URL or storage key");
    }
    updateData.logoUrl = trimmed;
  }

  if (input.customDomain !== undefined) {
    const normalized = input.customDomain?.trim().toLowerCase() || null;
    if (normalized) {
      const ws = await db.workspace.findUnique({
        where: { id: ctx.workspace.id },
        select: { plan: true },
      });
      if (ws && !PLAN_LIMITS[ws.plan].customDomainAllowed) {
        throw new Error(
          `CONFLICT: Custom domains require the AGENCY plan (current plan: ${ws.plan}).`
        );
      }
    }
    updateData.customDomain = normalized;
  }

  if (input.paymentSettings !== undefined) {
    const cleaned = parseWorkspacePaymentSettings(input.paymentSettings);
    updateData.paymentSettings = cleaned as unknown as Prisma.InputJsonValue;
  }

  if (input.notificationSettings !== undefined) {
    const cleanedNotif = parseNotificationSettings(input.notificationSettings);
    updateData.notificationSettings = cleanedNotif as unknown as Prisma.InputJsonValue;
  }

  try {
    const updated = await db.workspace.update({
      where: { id: ctx.workspace.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        slug: true,
        customDomain: true,
        logoUrl: true,
        brandColor: true,
        plan: true,
        updatedAt: true,
      },
    });

    await invalidateWorkspaceAuthCaches(ctx.workspace.id);

    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "WORKSPACE_SETTINGS_UPDATED",
      entityType: "Workspace",
      entityId: ctx.workspace.id,
      metadata: {
        name: updated.name,
        brandColor: updated.brandColor,
        customDomain: updated.customDomain,
        hasLogo: Boolean(updated.logoUrl),
      },
    });

    const safeColor = sanitizeBrandColor(updated.brandColor);
    return {
      ...updated,
      brandColor: safeColor,
      palette: deriveBrandPalette(safeColor),
    };
  } catch (err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error("CONFLICT: That custom domain is already assigned to another workspace");
    }
    throw err;
  }
}

export async function listWorkspaceMembers(ctx: AuthContext) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const members = await db.workspaceMember.findMany({
    where: { workspaceId: ctx.workspace.id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          emailVerified: true,
        },
      },
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  return members.map((m) => ({
    id: m.id,
    workspaceId: m.workspaceId,
    userId: m.userId,
    role: m.role,
    createdAt: m.createdAt,
    user: m.user,
  }));
}

export async function inviteWorkspaceMember(
  ctx: AuthContext,
  input: InviteWorkspaceMemberInput
) {
  if (ctx.role !== "OWNER" && ctx.role !== "ADMIN") {
    throw new AuthError("Forbidden: only OWNER or ADMIN can invite team members", 403, "FORBIDDEN");
  }

  await assertWorkspaceQuota(ctx.workspace.id, "members");

  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const rawPassword = input.password || crypto.randomBytes(12).toString("hex");
  const passwordHash = await hashPassword(rawPassword);

  const result = await db.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email: normalizedEmail },
      update: {},
      create: {
        email: normalizedEmail,
        name: cleanName,
        emailVerified: true,
        passwordHash,
      },
    });

    const existingAccount = await tx.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    });
    if (!existingAccount) {
      await tx.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: passwordHash,
        },
      });
    }

    const existingMember = await tx.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: ctx.workspace.id, userId: user.id },
      },
    });
    if (existingMember) {
      throw new Error("CONFLICT: That user is already a member of this workspace");
    }

    const membership = await tx.workspaceMember.create({
      data: {
        workspaceId: ctx.workspace.id,
        userId: user.id,
        role: input.role,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true, emailVerified: true },
        },
      },
    });

    return membership;
  });

  await invalidateAuthContextCache([result.userId]);

  await logActivity({
    workspaceId: ctx.workspace.id,
    actorId: ctx.user.id,
    action: "MEMBER_INVITED",
    entityType: "WorkspaceMember",
    entityId: result.id,
    metadata: { email: normalizedEmail, role: input.role, name: cleanName },
  });

  try {
    const baseUrl = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    await getEmailAdapter().sendNotification(
      normalizedEmail,
      `You've been invited to ${ctx.workspace.name} on Nodly`,
      `<p>Hi ${cleanName},</p><p>${ctx.user.name} invited you to join <strong>${ctx.workspace.name}</strong> as <strong>${input.role}</strong>.</p><p><a href="${baseUrl}/login?workspace=${ctx.workspace.slug}&email=${encodeURIComponent(normalizedEmail)}">Sign in to workspace</a></p>`
    );
  } catch {
    // non-blocking
  }

  return result;
}

export async function updateWorkspaceMemberRole(
  ctx: AuthContext,
  memberId: string,
  role: MemberRole
) {
  if (ctx.role !== "OWNER" && ctx.role !== "ADMIN") {
    throw new AuthError("Forbidden: only OWNER or ADMIN can update member roles", 403, "FORBIDDEN");
  }

  const target = await db.workspaceMember.findUnique({
    where: { id: memberId },
    include: { user: { select: { email: true, name: true } } },
  });
  if (!target || target.workspaceId !== ctx.workspace.id) {
    throw new Error("NOT_FOUND: Workspace member not found");
  }
  if (target.role === "OWNER") {
    throw new Error("CONFLICT: Workspace owner role cannot be modified here");
  }

  const updated = await db.workspaceMember.update({
    where: { id: memberId },
    data: { role },
  });

  await invalidateAuthContextCache([target.userId]);

  await logActivity({
    workspaceId: ctx.workspace.id,
    actorId: ctx.user.id,
    action: "MEMBER_ROLE_UPDATED",
    entityType: "WorkspaceMember",
    entityId: updated.id,
    metadata: { email: target.user.email, previousRole: target.role, role },
  });

  return updated;
}

export async function removeWorkspaceMember(ctx: AuthContext, memberId: string) {
  if (ctx.role !== "OWNER" && ctx.role !== "ADMIN") {
    throw new AuthError("Forbidden: only OWNER or ADMIN can remove team members", 403, "FORBIDDEN");
  }

  const target = await db.workspaceMember.findUnique({
    where: { id: memberId },
    include: { user: { select: { email: true } } },
  });
  if (!target || target.workspaceId !== ctx.workspace.id) {
    throw new Error("NOT_FOUND: Workspace member not found");
  }
  if (target.role === "OWNER") {
    throw new Error("CONFLICT: Cannot remove the workspace owner");
  }
  if (target.userId === ctx.user.id) {
    throw new Error("CONFLICT: You cannot remove yourself from the workspace");
  }

  await db.workspaceMember.delete({ where: { id: memberId } });
  await invalidateAuthContextCache([target.userId]);

  await logActivity({
    workspaceId: ctx.workspace.id,
    actorId: ctx.user.id,
    action: "MEMBER_REMOVED",
    entityType: "WorkspaceMember",
    entityId: memberId,
    metadata: { email: target.user.email, role: target.role },
  });
}

export async function getDashboardSummary(ctx: AuthContext) {
  const isClient = ctx.role === "CLIENT";
  const projectScope: Prisma.ProjectWhereInput = isClient
    ? { workspaceId: ctx.workspace.id, clientId: ctx.clientId ?? "__none__" }
    : { workspaceId: ctx.workspace.id };

  const invoiceScope: Prisma.InvoiceWhereInput = isClient
    ? { workspaceId: ctx.workspace.id, project: { clientId: ctx.clientId ?? "__none__" } }
    : { workspaceId: ctx.workspace.id };

  const canSeeFinancials = ctx.role === "OWNER" || ctx.role === "ADMIN";
  const isMemberOnly = ctx.role === "MEMBER";

  const [
    activeProjects,
    totalClientsCount,
    deliverablesAwaitingReview,
    invoicesPendingVerification,
    allInvoices,
    recentActivity,
    myAssignedTasks,
    openAnnotations,
  ] = await Promise.all([
    db.project.findMany({
      where: { ...projectScope, status: "ACTIVE" },
      include: {
        client: {
          select: { id: true, name: true, companyName: true, email: true },
        },
        milestones: {
          select: { id: true, status: true },
        },
        _count: {
          select: { deliverables: true, invoices: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
    isClient
      ? Promise.resolve(1)
      : db.client.count({ where: { workspaceId: ctx.workspace.id } }),
    db.deliverable.findMany({
      where: {
        status: "IN_REVIEW",
        project: projectScope,
      },
      include: {
        project: {
          select: {
            id: true,
            title: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
    canSeeFinancials
      ? db.invoice.findMany({
          where: {
            ...invoiceScope,
            status: "VERIFYING",
          },
          include: {
            project: {
              select: {
                id: true,
                title: true,
                client: { select: { id: true, name: true, companyName: true } },
              },
            },
          },
          orderBy: { updatedAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
    canSeeFinancials
      ? db.invoice.findMany({
          where: invoiceScope,
          select: {
            id: true,
            amount: true,
            currency: true,
            status: true,
          },
        })
      : Promise.resolve([]),
    db.activityEvent.findMany({
      where: isClient
        ? { workspaceId: ctx.workspace.id, project: { clientId: ctx.clientId ?? "__none__" } }
        : { workspaceId: ctx.workspace.id },
      include: {
        actor: { select: { id: true, name: true, email: true, avatarUrl: true } },
        project: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    isMemberOnly
      ? db.task.findMany({
          where: {
            assigneeId: ctx.user.id,
            status: { not: "DONE" },
            milestone: { project: { workspaceId: ctx.workspace.id } },
          },
          include: {
            milestone: {
              select: {
                id: true,
                title: true,
                project: { select: { id: true, title: true } },
              },
            },
          },
          orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
          take: 12,
        })
      : Promise.resolve([]),
    isMemberOnly
      ? db.annotation.findMany({
          where: {
            isResolved: false,
            version: {
              deliverable: {
                isLocked: false,
                project: { workspaceId: ctx.workspace.id },
              },
            },
          },
          include: {
            author: { select: { id: true, name: true } },
            version: {
              select: {
                versionNumber: true,
                deliverable: {
                  select: {
                    id: true,
                    title: true,
                    project: { select: { id: true, title: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  const paidByCurrency: Record<string, number> = {};
  const pendingByCurrency: Record<string, number> = {};
  let unpaidCount = 0;

  for (const inv of allInvoices) {
    const amt = Number(inv.amount);
    if (inv.status === "PAID") {
      paidByCurrency[inv.currency] = (paidByCurrency[inv.currency] ?? 0) + amt;
    } else if (inv.status === "SENT" || inv.status === "VERIFYING" || inv.status === "OVERDUE") {
      pendingByCurrency[inv.currency] = (pendingByCurrency[inv.currency] ?? 0) + amt;
      unpaidCount += 1;
    }
  }

  const storage = getStorageAdapter();

  const [deliverablesWithUrls, pendingVerificationWithUrls] = await Promise.all([
    Promise.all(
      deliverablesAwaitingReview.map(async (d) => {
        const latest = d.versions[0] ?? null;
        const previewUrl =
          latest && d.type === "FILE"
            ? await storage.getDownloadSignedUrl(latest.fileKey)
            : latest?.fileKey ?? null;
        return {
          id: d.id,
          title: d.title,
          type: d.type,
          status: d.status,
          currentVersion: d.currentVersion,
          updatedAt: d.updatedAt,
          project: d.project,
          latestVersion: latest ? { ...latest, signedUrl: previewUrl } : null,
        };
      })
    ),
    Promise.all(
      invoicesPendingVerification.map(async (inv) => ({
        ...inv,
        amount: Number(inv.amount),
        proofSignedUrl: inv.proofFileKey
          ? await storage.getDownloadSignedUrl(inv.proofFileKey)
          : null,
      }))
    ),
  ]);

  return {
    kpis: {
      activeProjectsCount: activeProjects.length,
      totalClientsCount,
      deliverablesAwaitingReviewCount: deliverablesAwaitingReview.length,
      invoicesPendingVerificationCount: invoicesPendingVerification.length,
      unpaidInvoicesCount: unpaidCount,
      paidRevenueByCurrency: paidByCurrency,
      pendingRevenueByCurrency: pendingByCurrency,
    },
    activeProjects: activeProjects.map((p) => {
      const completedMilestones = p.milestones.filter((m) => m.status === "COMPLETED").length;
      return {
        id: p.id,
        title: p.title,
        mode: p.mode,
        status: p.status,
        maxRevisions: p.maxRevisions,
        usedRevisions: p.usedRevisions,
        dueDate: p.dueDate,
        updatedAt: p.updatedAt,
        client: p.client,
        milestonesTotal: p.milestones.length,
        milestonesCompleted: completedMilestones,
        deliverablesCount: p._count.deliverables,
        invoicesCount: p._count.invoices,
      };
    }),
    deliverablesAwaitingReview: deliverablesWithUrls,
    invoicesPendingVerification: pendingVerificationWithUrls,
    recentActivity,
    myAssignedTasks,
    openAnnotations,
  };
}
