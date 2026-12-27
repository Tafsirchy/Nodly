import type { MemberRole, PlanType, PlatformRole } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import {
  type AuthContext,
  AuthError,
  invalidateAuthContextCache,
  invalidateWorkspaceAuthCaches,
} from "@/lib/rbac";
import { sanitizeBrandColor } from "@/lib/security";
import { logActivity } from "@/modules/audit";
import { notifyWorkspaceSuspensionChanged } from "@/modules/notifications";

function assertSuperAdmin(ctx: AuthContext) {
  if (!ctx.isSuperAdmin) {
    throw new AuthError(
      "Forbidden: Platform Super Admin privileges required",
      403,
      "SUPER_ADMIN_REQUIRED"
    );
  }
}

export async function getPlatformOverview(ctx: AuthContext) {
  assertSuperAdmin(ctx);

  const [
    workspaces,
    usersCount,
    superAdminsCount,
    projectsCount,
    deliverablesCount,
    invoices,
    globalActivity,
  ] = await Promise.all([
    db.workspace.findMany({
      include: {
        _count: {
          select: {
            members: true,
            clients: true,
            projects: true,
            invoices: true,
          },
        },
        invoices: {
          select: { amount: true, currency: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.user.count(),
    db.user.count({ where: { platformRole: "SUPER_ADMIN" } }),
    db.project.count(),
    db.deliverable.count(),
    db.invoice.findMany({
      select: { amount: true, currency: true, status: true },
    }),
    db.activityEvent.findMany({
      include: {
        actor: { select: { id: true, name: true, email: true } },
        workspace: { select: { id: true, name: true, slug: true } },
        project: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const paidByCurrency: Record<string, number> = {};
  const pendingByCurrency: Record<string, number> = {};

  for (const inv of invoices) {
    const amt = Number(inv.amount);
    if (inv.status === "PAID") {
      paidByCurrency[inv.currency] = (paidByCurrency[inv.currency] ?? 0) + amt;
    } else if (inv.status === "SENT" || inv.status === "VERIFYING" || inv.status === "OVERDUE") {
      pendingByCurrency[inv.currency] = (pendingByCurrency[inv.currency] ?? 0) + amt;
    }
  }

  const env = getEnv();

  return {
    kpis: {
      totalWorkspaces: workspaces.length,
      activeWorkspaces: workspaces.filter((w) => !w.isSuspended).length,
      suspendedWorkspaces: workspaces.filter((w) => w.isSuspended).length,
      totalUsers: usersCount,
      superAdminsCount,
      totalProjects: projectsCount,
      totalDeliverables: deliverablesCount,
      paidByCurrency,
      pendingByCurrency,
    },
    adapters: {
      storageDriver: env.STORAGE_DRIVER,
      emailDriver: env.EMAIL_DRIVER,
      smsDriver: env.SMS_DRIVER,
      cacheDriver: env.CACHE_DRIVER,
      paymentDriver: env.PAYMENT_DRIVER,
      demoMode: env.NEXT_PUBLIC_DEMO_MODE,
    },
    workspaces: workspaces.map((w) => {
      let paidBdt = 0;
      let paidUsd = 0;
      for (const i of w.invoices) {
        if (i.status === "PAID") {
          if (i.currency === "BDT") paidBdt += Number(i.amount);
          else if (i.currency === "USD") paidUsd += Number(i.amount);
        }
      }
      return {
        id: w.id,
        name: w.name,
        slug: w.slug,
        customDomain: w.customDomain,
        brandColor: sanitizeBrandColor(w.brandColor),
        plan: w.plan,
        isSuspended: w.isSuspended,
        createdAt: w.createdAt,
        counts: w._count,
        paidBdt,
        paidUsd,
      };
    }),
    globalActivity,
  };
}

export async function listAllUsers(ctx: AuthContext) {
  assertSuperAdmin(ctx);

  const users = await db.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      platformRole: true,
      emailVerified: true,
      createdAt: true,
      memberships: {
        include: {
          workspace: {
            select: { id: true, name: true, slug: true, plan: true, isSuspended: true },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: [{ platformRole: "desc" }, { createdAt: "asc" }],
  });

  return users;
}

export interface CreateTenantWorkspaceInput {
  name: string;
  slug: string;
  plan: PlanType;
  brandColor?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
}

export async function createTenantWorkspace(
  ctx: AuthContext,
  input: CreateTenantWorkspaceInput
) {
  assertSuperAdmin(ctx);

  const cleanSlug = input.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (cleanSlug.length < 2) {
    throw new Error("BAD_REQUEST: Workspace slug must be at least 2 characters.");
  }

  const existingSlug = await db.workspace.findUnique({
    where: { slug: cleanSlug },
    select: { id: true },
  });
  if (existingSlug) {
    throw new Error("CONFLICT: A workspace with this slug already exists.");
  }

  const normalizedEmail = input.ownerEmail.trim().toLowerCase();
  const passwordHash = await hashPassword(input.ownerPassword);
  const safeColor = sanitizeBrandColor(input.brandColor);

  const created = await db.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: input.name.trim(),
        slug: cleanSlug,
        plan: input.plan,
        brandColor: safeColor,
      },
    });

    const user = await tx.user.upsert({
      where: { email: normalizedEmail },
      update: {},
      create: {
        email: normalizedEmail,
        name: input.ownerName.trim(),
        emailVerified: true,
        passwordHash,
      },
    });

    const existingAcc = await tx.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    });
    if (!existingAcc) {
      await tx.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: passwordHash,
        },
      });
    }

    await tx.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        role: "OWNER",
      },
    });

    return { workspace, owner: user };
  });

  await invalidateAuthContextCache([created.owner.id]);

  await logActivity({
    workspaceId: created.workspace.id,
    actorId: ctx.user.id,
    action: "SUPER_ADMIN_WORKSPACE_CREATED",
    entityType: "Workspace",
    entityId: created.workspace.id,
    metadata: {
      name: created.workspace.name,
      slug: created.workspace.slug,
      plan: created.workspace.plan,
      ownerEmail: created.owner.email,
    },
  });

  return created.workspace;
}

export interface UpdateTenantWorkspaceInput {
  plan?: PlanType;
  isSuspended?: boolean;
  name?: string;
}

export async function updateTenantWorkspace(
  ctx: AuthContext,
  workspaceId: string,
  input: UpdateTenantWorkspaceInput
) {
  assertSuperAdmin(ctx);

  const target = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { id: true, name: true, plan: true, isSuspended: true },
  });
  if (!target) {
    throw new Error("NOT_FOUND: Workspace not found");
  }

  const updated = await db.workspace.update({
    where: { id: workspaceId },
    data: {
      ...(input.plan !== undefined ? { plan: input.plan } : {}),
      ...(input.isSuspended !== undefined ? { isSuspended: input.isSuspended } : {}),
      ...(input.name !== undefined && input.name.trim() ? { name: input.name.trim() } : {}),
    },
  });

  await invalidateWorkspaceAuthCaches(workspaceId);

  await logActivity({
    workspaceId: updated.id,
    actorId: ctx.user.id,
    action:
      input.isSuspended !== undefined
        ? input.isSuspended
          ? "SUPER_ADMIN_WORKSPACE_SUSPENDED"
          : "SUPER_ADMIN_WORKSPACE_ACTIVATED"
        : "SUPER_ADMIN_WORKSPACE_UPDATED",
    entityType: "Workspace",
    entityId: updated.id,
    metadata: {
      plan: updated.plan,
      isSuspended: updated.isSuspended,
      name: updated.name,
    },
  });

  if (input.isSuspended !== undefined && input.isSuspended !== target.isSuspended) {
    void notifyWorkspaceSuspensionChanged({
      workspaceId: updated.id,
      workspaceName: updated.name,
      isSuspended: updated.isSuspended,
    });
  }

  return updated;
}

export interface UpdateUserRoleInput {
  platformRole?: PlatformRole;
  membershipId?: string;
  workspaceRole?: MemberRole;
}

export async function updateUserRole(
  ctx: AuthContext,
  targetUserId: string,
  input: UpdateUserRoleInput
) {
  assertSuperAdmin(ctx);

  const user = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, email: true, platformRole: true },
  });
  if (!user) {
    throw new Error("NOT_FOUND: User not found");
  }

  // Prevent locking out the last Platform Super Admin
  if (input.platformRole === "USER" && user.platformRole === "SUPER_ADMIN") {
    const superAdminCount = await db.user.count({
      where: { platformRole: "SUPER_ADMIN" },
    });
    if (superAdminCount <= 1) {
      throw new Error(
        "CONFLICT: Cannot demote the last Platform Super Admin."
      );
    }
  }

  let updatedWorkspaceId = ctx.workspace.id;

  if (input.platformRole !== undefined) {
    await db.user.update({
      where: { id: targetUserId },
      data: { platformRole: input.platformRole },
    });
  }

  if (input.membershipId && input.workspaceRole) {
    const membership = await db.workspaceMember.findUnique({
      where: { id: input.membershipId },
      select: { id: true, userId: true, workspaceId: true },
    });
    if (!membership || membership.userId !== targetUserId) {
      throw new Error("NOT_FOUND: Workspace membership not found for user");
    }
    updatedWorkspaceId = membership.workspaceId;
    await db.workspaceMember.update({
      where: { id: membership.id },
      data: { role: input.workspaceRole },
    });
  }

  await invalidateAuthContextCache([targetUserId]);

  await logActivity({
    workspaceId: updatedWorkspaceId,
    actorId: ctx.user.id,
    action: "SUPER_ADMIN_ROLE_UPDATED",
    entityType: "User",
    entityId: targetUserId,
    metadata: {
      email: user.email,
      platformRole: input.platformRole,
      workspaceRole: input.workspaceRole,
    },
  });

  return { ok: true };
}
