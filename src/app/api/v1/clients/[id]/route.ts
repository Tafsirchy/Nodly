import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth } from "@/lib/rbac";
import { getClientById } from "@/modules/clients";

const paramsSchema = z.object({
  id: z.string().min(1),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "clients:detail",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const client = await getClientById(ctx, id);
    return NextResponse.json({ data: client }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
