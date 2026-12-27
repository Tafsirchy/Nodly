import { NextRequest, NextResponse } from "next/server";
import { getDevEmailOutbox } from "@/lib/adapters/email/console.driver";
import { getDevSmsOutbox } from "@/lib/adapters/sms/console.driver";
import { getEnv, isDemoMode } from "@/lib/env";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireWorkspaceRole } from "@/lib/rbac";

/**
 * Dev/Demo Outbox inspector so agency owners can preview rendered HTML emails
 * and console SMS deliveries live inside Settings -> Notifications & SMS.
 * Strictly returns 404 when NEXT_PUBLIC_DEMO_MODE !== "true".
 */
export async function GET(req: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: "Not available in production" }, { status: 404 });
  }

  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "notifications:outbox",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    await requireWorkspaceRole(["OWNER", "ADMIN"], req.headers);
    const env = getEnv();
    return NextResponse.json(
      {
        data: {
          emailDriver: env.EMAIL_DRIVER,
          smsDriver: env.SMS_DRIVER,
          emails: getDevEmailOutbox(),
          sms: getDevSmsOutbox(),
        },
      },
      { status: 200, headers: rl.headers }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
