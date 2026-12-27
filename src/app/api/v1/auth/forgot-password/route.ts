import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLastDevResetLink } from "@/lib/adapters/email/console.driver";
import { auth } from "@/lib/auth";
import { getEnv, isDemoMode } from "@/lib/env";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/rbac";

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 8,
    windowSec: 60,
    keyPrefix: "auth:forgot-password",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const body: unknown = await req.json();
    const { email } = forgotSchema.parse(body);
    const normalizedEmail = email.toLowerCase();
    const baseUrl = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

    await auth.api.requestPasswordReset({
      body: {
        email: normalizedEmail,
        redirectTo: `${baseUrl}/reset-password`,
      },
      headers: req.headers,
    });

    const env = getEnv();
    const showDevLink = isDemoMode() && env.EMAIL_DRIVER === "console";
    const devReset = showDevLink ? getLastDevResetLink(normalizedEmail) : null;

    return NextResponse.json(
      {
        ok: true,
        message:
          "If an account exists for that email, a password reset link has been sent.",
        ...(showDevLink && devReset ? { devResetLink: devReset.url } : {}),
      },
      { status: 200, headers: rl.headers }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
