import { hashPassword } from "better-auth/crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/rbac";
import { sanitizeBrandColor } from "@/lib/security";
import { logActivity } from "@/modules/audit";
import { notifyWelcomeWorkspace } from "@/modules/notifications";

const signupSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid work email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  workspaceName: z.string().trim().min(2, "Agency or studio name is required").max(100),
  workspaceSlug: z
    .string()
    .trim()
    .min(2, "Workspace URL slug must be at least 2 characters")
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  plan: z.enum(["SOLO", "TEAM", "AGENCY"]).default("SOLO"),
  brandColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 10,
    windowSec: 60,
    keyPrefix: "auth:signup",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const body: unknown = await req.json();
    const parsed = signupSchema.parse(body);

    const normalizedEmail = parsed.email.toLowerCase();
    const cleanSlug = parsed.workspaceSlug
      .toLowerCase()
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    const [existingUser, existingWorkspace] = await Promise.all([
      db.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } }),
      db.workspace.findUnique({ where: { slug: cleanSlug }, select: { id: true } }),
    ]);

    if (existingUser) {
      throw new Error("CONFLICT: An account with this email already exists. Please sign in instead.");
    }
    if (existingWorkspace) {
      throw new Error("CONFLICT: That workspace URL slug is already taken. Try another slug.");
    }

    const passwordHash = await hashPassword(parsed.password);
    const safeColor = sanitizeBrandColor(parsed.brandColor);

    const created = await db.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name: parsed.workspaceName,
          slug: cleanSlug,
          plan: parsed.plan,
          brandColor: safeColor,
        },
      });

      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          name: parsed.name,
          emailVerified: true,
          passwordHash,
        },
      });

      await tx.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: passwordHash,
        },
      });

      await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: "OWNER",
        },
      });

      return { workspace, user };
    });

    await logActivity({
      workspaceId: created.workspace.id,
      actorId: created.user.id,
      action: "WORKSPACE_SELF_REGISTERED",
      entityType: "Workspace",
      entityId: created.workspace.id,
      metadata: {
        name: created.workspace.name,
        slug: created.workspace.slug,
        plan: created.workspace.plan,
      },
    });

    void notifyWelcomeWorkspace({
      workspaceName: created.workspace.name,
      workspaceSlug: created.workspace.slug,
      brandColor: created.workspace.brandColor,
      ownerName: created.user.name,
      ownerEmail: created.user.email,
    });

    // Establish real BetterAuth session immediately
    const authRes = await auth.api.signInEmail({
      body: {
        email: normalizedEmail,
        password: parsed.password,
      },
      headers: req.headers,
      asResponse: true,
    });

    const response = NextResponse.json(
      {
        ok: true,
        redirectTo: "/dashboard",
        workspace: {
          id: created.workspace.id,
          name: created.workspace.name,
          slug: created.workspace.slug,
          plan: created.workspace.plan,
        },
      },
      { status: 201, headers: rl.headers }
    );

    const setCookies = authRes.headers.getSetCookie();
    for (const cookie of setCookies) {
      response.headers.append("set-cookie", cookie);
    }

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
