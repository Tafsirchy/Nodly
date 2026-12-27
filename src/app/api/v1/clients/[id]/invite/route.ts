import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLastDevMagicLink } from "@/lib/adapters/email/console.driver";
import { auth } from "@/lib/auth";
import { getEnv, isDemoMode } from "@/lib/env";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";
import { logActivity } from "@/modules/audit";
import { getClientById } from "@/modules/clients";

const paramsSchema = z.object({
  id: z.string().min(1),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 10,
    windowSec: 60,
    keyPrefix: "clients:invite",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const client = await getClientById(ctx, id);

    await auth.api.signInMagicLink({
      body: {
        email: client.email,
        callbackURL: "/portal",
      },
      headers: req.headers,
    });

    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "CLIENT_INVITED",
      entityType: "Client",
      entityId: client.id,
      metadata: {
        email: client.email,
        name: client.name,
      },
    });

    const env = getEnv();
    const showDevLink = isDemoMode() && env.EMAIL_DRIVER === "console";
    const devEntry = showDevLink ? getLastDevMagicLink(client.email) : null;

    return NextResponse.json(
      {
        ok: true,
        email: client.email,
        message: `Portal magic link sent to ${client.email}`,
        ...(showDevLink ? { devMagicLink: devEntry?.url ?? null } : {}),
      },
      { status: 200, headers: rl.headers }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
