import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { DEMO_PASSWORD, DEMO_PERSONAS } from "@/lib/demo";
import { isDemoMode } from "@/lib/env";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/rbac";

const demoSwitchSchema = z.object({
  email: z.string().trim().email(),
});

export async function POST(req: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rl = await enforceRateLimit(req, {
    limit: 25,
    windowSec: 60,
    keyPrefix: "auth:demo-switch",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const body: unknown = await req.json();
    const { email } = demoSwitchSchema.parse(body);
    const normalizedEmail = email.toLowerCase();

    const persona = DEMO_PERSONAS.find(
      (p) => p.email.toLowerCase() === normalizedEmail
    );
    if (!persona) {
      throw new Error("BAD_REQUEST: Selected email is not a valid demo persona");
    }

    const authResponse = await auth.api.signInEmail({
      body: {
        email: persona.email,
        password: DEMO_PASSWORD,
      },
      asResponse: true,
      headers: req.headers,
    });

    if (!authResponse.ok) {
      return NextResponse.json(
        { error: "Demo sign-in failed. Ensure the database is seeded." },
        { status: 401, headers: rl.headers }
      );
    }

    const res = NextResponse.json(
      {
        ok: true,
        redirectTo: persona.redirectTo,
        persona: {
          email: persona.email,
          name: persona.name,
          role: persona.role,
          title: persona.title,
        },
      },
      { status: 200, headers: rl.headers }
    );

    const setCookies =
      typeof authResponse.headers.getSetCookie === "function"
        ? authResponse.headers.getSetCookie()
        : [];

    if (setCookies.length > 0) {
      for (const cookie of setCookies) {
        res.headers.append("set-cookie", cookie);
      }
    } else {
      const single = authResponse.headers.get("set-cookie");
      if (single) {
        res.headers.append("set-cookie", single);
      }
    }

    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
