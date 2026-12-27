import { db } from "@/lib/db";
import { assertWorkspaceQuota } from "@/lib/plans";
import {
  type AuthContext,
  AuthError,
  assertTenantAccess,
  invalidateAuthContextCache,
  isAgencyRole,
} from "@/lib/rbac";
import { logActivity } from "@/modules/audit";

export interface CreateClientInput {
  name: string;
  email: string;
  companyName?: string | null;
  phone?: string | null;
}

export async function listClients(ctx: AuthContext) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const clients = await db.client.findMany({
    where: { workspaceId: ctx.workspace.id },
    include: {
      user: {
        select: { id: true, email: true, name: true, avatarUrl: true, emailVerified: true },
      },
      projects: {
        select: { id: true, title: true, status: true, mode: true },
        orderBy: { updatedAt: "desc" },
      },
      _count: {
        select: { projects: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return clients;
}

export async function getClientById(ctx: AuthContext, clientId: string) {
  const client = await db.client.findUnique({
    where: { id: clientId },
    include: {
      user: {
        select: { id: true, email: true, name: true, avatarUrl: true, emailVerified: true },
      },
      projects: {
        include: {
          _count: {
            select: { deliverables: true, invoices: true, milestones: true },
          },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!client) {
    throw new Error("NOT_FOUND: Client not found");
  }

  assertTenantAccess(ctx, client.workspaceId, client.id);

  return client;
}

/**
 * Creates a Client record AND upserts the corresponding User + WorkspaceMember(role: CLIENT)
 * so the client can immediately sign in via Magic Link without manual account creation.
 */
export async function createClient(ctx: AuthContext, input: CreateClientInput) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  await assertWorkspaceQuota(ctx.workspace.id, "clients");

  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const cleanCompany = input.companyName?.trim() || null;
  const cleanPhone = input.phone?.trim() || null;

  const existing = await db.client.findUnique({
    where: {
      workspaceId_email: {
        workspaceId: ctx.workspace.id,
        email: normalizedEmail,
      },
    },
    select: { id: true },
  });

  if (existing) {
    throw new Error("CONFLICT: A client with this email already exists in your workspace");
  }

  const result = await db.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email: normalizedEmail },
      update: {},
      create: {
        email: normalizedEmail,
        name: cleanName,
        emailVerified: false,
      },
    });

    const existingMembership = await tx.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: ctx.workspace.id,
          userId: user.id,
        },
      },
    });

    if (!existingMembership) {
      await tx.workspaceMember.create({
        data: {
          workspaceId: ctx.workspace.id,
          userId: user.id,
          role: "CLIENT",
        },
      });
    }

    const client = await tx.client.create({
      data: {
        workspaceId: ctx.workspace.id,
        userId: user.id,
        name: cleanName,
        email: normalizedEmail,
        companyName: cleanCompany,
        phone: cleanPhone,
      },
      include: {
        user: {
          select: { id: true, email: true, name: true, avatarUrl: true, emailVerified: true },
        },
        _count: {
          select: { projects: true },
        },
      },
    });

    return { client, userId: user.id };
  });

  await invalidateAuthContextCache([result.userId]);

  await logActivity({
    workspaceId: ctx.workspace.id,
    actorId: ctx.user.id,
    action: "CLIENT_CREATED",
    entityType: "Client",
    entityId: result.client.id,
    metadata: {
      name: result.client.name,
      email: result.client.email,
      companyName: result.client.companyName,
    },
  });

  return result.client;
}
