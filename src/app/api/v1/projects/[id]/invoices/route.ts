import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth, requireWorkspaceRole } from "@/lib/rbac";
import { createInvoice, listProjectInvoices } from "@/modules/invoices";

const paramsSchema = z.object({
  id: z.string().min(1),
});

const createInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(40).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  amount: z.coerce.number().positive("Amount must be greater than 0").max(999999999),
  currency: z.string().trim().min(3).max(6).default("BDT"),
  paymentMethod: z
    .enum(["STRIPE", "BKASH", "NAGAD", "BANK_TRANSFER"])
    .default("BKASH"),
  dueDate: z.string().min(1, "dueDate is required"),
  status: z.enum(["DRAFT", "SENT", "VERIFYING", "PAID", "OVERDUE"]).optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "invoices:project:list",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const invoices = await listProjectInvoices(ctx, id);
    return NextResponse.json({ data: invoices }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "invoices:create",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"], req.headers);
    const { id } = paramsSchema.parse(await context.params);
    const body: unknown = await req.json();
    const parsed = createInvoiceSchema.parse(body);

    const invoice = await createInvoice(ctx, id, parsed);
    return NextResponse.json({ data: invoice }, { status: 201, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
