import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLastDevMagicLink } from "@/lib/adapters/email/console.driver";
import { auth } from "@/lib/auth";
import { getEnv, isDemoMode } from "@/lib/env";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/rbac";

const magicLinkSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address"),
  callbackURL: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || (val.startsWith("/") && !val.startsWith("//")),
      "callbackURL must be a relative path"
    ),
});

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 10,
    windowSec: 60,
    keyPrefix: "auth:magic-link",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const body: unknown = await req.json();
    const { email, callbackURL } = magicLinkSchema.parse(body);
    const normalizedEmail = email.toLowerCase();

    await auth.api.signInMagicLink({
      body: {
        email: normalizedEmail,
        callbackURL: callbackURL ?? "/portal",
      },
      headers: req.headers,
    });

    const env = getEnv();
    const showDevLink = isDemoMode() && env.EMAIL_DRIVER === "console";
    const devEntry = showDevLink ? getLastDevMagicLink(normalizedEmail) : null;

    return NextResponse.json(
      {
        ok: true,
        message: "Magic sign-in link sent.",
        ...(showDevLink ? { devMagicLink: devEntry?.url ?? null } : {}),
      },
      { status: 200, headers: rl.headers }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
