import type { MemberRole, PlatformRole } from "@prisma/client";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getCacheAdapter } from "@/lib/adapters/cache";
import {
  parseWorkspacePaymentSettings,
  type WorkspacePaymentSettings,
} from "@/lib/adapters/payment/bd-manual.driver";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { sanitizeBrandColor } from "@/lib/security";

export const ADMIN_INSPECT_COOKIE = "nodly_admin_workspace";

export interface AuthContext {
  user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    platformRole: PlatformRole;
  };
  isSuperAdmin: boolean;
  isInspectingTenant: boolean;
  workspace: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    brandColor: string;
    plan: string;
    customDomain: string | null;
    isSuspended: boolean;
    paymentSettings: WorkspacePaymentSettings;
  };
  role: MemberRole;
  clientId: string | null;
}

export class AuthError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 401, code = "UNAUTHORIZED") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const AGENCY_ROLES: MemberRole[] = ["OWNER", "ADMIN", "MEMBER"];

export function isAgencyRole(role: MemberRole): boolean {
  return AGENCY_ROLES.includes(role);
}

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

/**
 * Internal resolver used by both direct API route calls and React.cache() RSC deduplication.
 * Uses a zero-cookie fast path and collapses User + Membership + Workspace + ClientProfile into 1 DB query.
 */
async function resolveAuthContext(hdrs: Headers): Promise<AuthContext | null> {
  const cookieHeader = hdrs.get("cookie");
  if (!cookieHeader || !cookieHeader.includes("better-auth.session_token")) {
    return null;
  }

  const session = await auth.api.getSession({ headers: hdrs });
  if (!session?.user) return null;

  const inspectWorkspaceId = readCookieValue(cookieHeader, ADMIN_INSPECT_COOKIE);

  const cache = getCacheAdapter();
  const cacheKey = inspectWorkspaceId
    ? `rbac:ctx:${session.user.id}:inspect:${inspectWorkspaceId}`
    : `rbac:ctx:${session.user.id}`;
  const cached = await cache.get<AuthContext>(cacheKey);
  if (cached) return cached;

  const userRecord = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      platformRole: true,
      memberships: {
        include: { workspace: true },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
      clientProfiles: {
        select: { id: true, workspaceId: true },
      },
    },
  });
  if (!userRecord) return null;

  const user = {
    id: userRecord.id,
    email: userRecord.email,
    name: userRecord.name,
    avatarUrl: userRecord.avatarUrl,
    platformRole: userRecord.platformRole,
  };
  const isSuperAdmin = user.platformRole === "SUPER_ADMIN";

  // Super Admin inspecting a specific tenant workspace
  if (isSuperAdmin && inspectWorkspaceId) {
    const inspected = await db.workspace.findUnique({
      where: { id: inspectWorkspaceId },
    });
    if (inspected) {
      const ctx: AuthContext = {
        user,
        isSuperAdmin: true,
        isInspectingTenant: true,
        workspace: {
          id: inspected.id,
          name: inspected.name,
          slug: inspected.slug,
          logoUrl: inspected.logoUrl,
          brandColor: sanitizeBrandColor(inspected.brandColor),
          plan: inspected.plan,
          customDomain: inspected.customDomain,
          isSuspended: inspected.isSuspended,
          paymentSettings: parseWorkspacePaymentSettings(inspected.paymentSettings),
        },
        role: "OWNER",
        clientId: null,
      };
      await cache.set(cacheKey, ctx, 120);
      return ctx;
    }
  }

  const membership = userRecord.memberships[0];
  if (!membership) return null;

  let clientId: string | null = null;
  if (membership.role === "CLIENT") {
    const matchedProfile = userRecord.clientProfiles.find(
      (cp) => cp.workspaceId === membership.workspaceId
    );
    if (matchedProfile) {
      clientId = matchedProfile.id;
    } else {
      const clientByEmail = await db.client.findFirst({
        where: {
          workspaceId: membership.workspaceId,
          email: user.email,
        },
        select: { id: true },
      });
      clientId = clientByEmail?.id ?? null;
    }
  }

  const ctx: AuthContext = {
    user,
    isSuperAdmin,
    isInspectingTenant: false,
    workspace: {
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
      logoUrl: membership.workspace.logoUrl,
      brandColor: sanitizeBrandColor(membership.workspace.brandColor),
      plan: membership.workspace.plan,
      customDomain: membership.workspace.customDomain,
      isSuspended: membership.workspace.isSuspended,
      paymentSettings: parseWorkspacePaymentSettings(membership.workspace.paymentSettings),
    },
    role: membership.role,
    clientId,
  };

  await cache.set(cacheKey, ctx, 300);
  return ctx;
}

/**
 * Per-request deduplicated RSC auth resolver (React.cache).
 * Eliminates triple BetterAuth session lookups across RootLayout + ShellLayout + Page.
 */
const getCachedRequestAuthContext = cache(async (): Promise<AuthContext | null> => {
  const hdrs = await headers();
  return resolveAuthContext(hdrs);
});

/**
 * Resolves the authenticated BetterAuth session and active tenant WorkspaceMember context.
 * Supports Super Admin cross-tenant inspection via `nodly_admin_workspace` cookie.
 * Automatically deduplicated per HTTP request when called from Server Components.
 */
export async function getAuthContext(reqHeaders?: Headers): Promise<AuthContext | null> {
  if (reqHeaders) {
    return resolveAuthContext(reqHeaders);
  }
  return getCachedRequestAuthContext();
}

export async function invalidateAuthContextCache(userIds: string[]): Promise<void> {
  const cache = getCacheAdapter();
  await Promise.all(userIds.map((id) => cache.del(`rbac:ctx:${id}`)));
}

export async function invalidateWorkspaceAuthCaches(workspaceId: string): Promise<void> {
  const [members, superAdmins] = await Promise.all([
    db.workspaceMember.findMany({
      where: { workspaceId },
      select: { userId: true },
    }),
    db.user.findMany({
      where: { platformRole: "SUPER_ADMIN" },
      select: { id: true },
    }),
  ]);
  const cache = getCacheAdapter();
  await Promise.all([
    ...members.map((m) => cache.del(`rbac:ctx:${m.userId}`)),
    ...superAdmins.map((sa) => cache.del(`rbac:ctx:${sa.id}:inspect:${workspaceId}`)),
  ]);
}

export async function requireAuth(reqHeaders?: Headers): Promise<AuthContext> {
  const ctx = await getAuthContext(reqHeaders);
  if (!ctx) {
    throw new AuthError("Authentication required", 401, "UNAUTHORIZED");
  }
  if (ctx.workspace.isSuspended && !ctx.isSuperAdmin) {
    throw new AuthError(
      "This workspace has been suspended by the platform administrator.",
      403,
      "WORKSPACE_SUSPENDED"
    );
  }
  return ctx;
}

export async function requireWorkspaceRole(
  allowedRoles: MemberRole[],
  reqHeaders?: Headers
): Promise<AuthContext> {
  const ctx = await requireAuth(reqHeaders);
  if (!allowedRoles.includes(ctx.role)) {
    throw new AuthError(
      `Forbidden: requires one of [${allowedRoles.join(", ")}]`,
      403,
      "FORBIDDEN"
    );
  }
  return ctx;
}

/**
 * Strict multi-tenant IDOR guard: verifies resource belongs to the authenticated user's workspace
 * (and for CLIENT role, verifies the project belongs to the client's assigned clientId).
 */
export function assertTenantAccess(
  ctx: AuthContext,
  resourceWorkspaceId: string,
  resourceClientId?: string | null
): void {
  if (ctx.workspace.id !== resourceWorkspaceId) {
    throw new AuthError("Forbidden: cross-tenant access denied", 403, "TENANT_MISMATCH");
  }
  if (ctx.role === "CLIENT") {
    if (!ctx.clientId || (resourceClientId !== undefined && resourceClientId !== ctx.clientId)) {
      throw new AuthError("Forbidden: project not assigned to client", 403, "CLIENT_SCOPE_DENIED");
    }
  }
}

export async function requireSuperAdmin(reqHeaders?: Headers): Promise<AuthContext> {
  const ctx = await getAuthContext(reqHeaders);
  if (!ctx) {
    throw new AuthError("Authentication required", 401, "UNAUTHORIZED");
  }
  if (!ctx.isSuperAdmin) {
    throw new AuthError(
      "Forbidden: Platform Super Admin access required",
      403,
      "SUPER_ADMIN_REQUIRED"
    );
  }
  return ctx;
}

/**
 * Server Component page helper: redirects unauthenticated, suspended, or wrong-role users cleanly.
 */
export async function requirePageAuth(
  mode: "agency" | "client" | "super_admin" | "any" = "any"
): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  if (ctx.workspace.isSuspended && !ctx.isSuperAdmin) {
    redirect("/suspended");
  }
  if (mode === "super_admin" && !ctx.isSuperAdmin) {
    redirect(ctx.role === "CLIENT" ? "/portal" : "/dashboard");
  }
  if (mode === "agency" && ctx.role === "CLIENT") {
    redirect("/portal");
  }
  if (mode === "client" && ctx.role !== "CLIENT") {
    redirect("/dashboard");
  }
  return ctx;
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  if (
    err &&
    typeof err === "object" &&
    "name" in err &&
    (err as { name: string }).name === "ZodError"
  ) {
    return NextResponse.json(
      { error: "Validation failed", details: (err as { issues?: unknown }).issues },
      { status: 400 }
    );
  }
  if (err instanceof Error && err.message.startsWith("BAD_REQUEST:")) {
    return NextResponse.json(
      { error: err.message.replace("BAD_REQUEST:", "").trim() },
      { status: 400 }
    );
  }
  if (err instanceof Error && err.message.startsWith("NOT_FOUND:")) {
    return NextResponse.json(
      { error: err.message.replace("NOT_FOUND:", "").trim() },
      { status: 404 }
    );
  }
  if (err instanceof Error && err.message.startsWith("CONFLICT:")) {
    return NextResponse.json(
      { error: err.message.replace("CONFLICT:", "").trim() },
      { status: 409 }
    );
  }
  console.error("[API Error]", err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
