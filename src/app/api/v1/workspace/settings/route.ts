import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, requireAuth, requireWorkspaceRole } from "@/lib/rbac";
import {
  getWorkspaceSettings,
  updateWorkspaceSettings,
} from "@/modules/workspace";

const bdAccountSchema = z
  .object({
    accountTitle: z.string().trim().max(120).default(""),
    accountNumber: z.string().trim().max(80).default(""),
    branchOrType: z.string().trim().max(160).default(""),
    instructions: z.string().trim().max(400).optional(),
  })
  .optional();

const updateWorkspaceSettingsSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Brand color must be a 6-digit hex code like #0F766E")
    .optional(),
  logoUrl: z.string().trim().max(500).nullable().optional(),
  customDomain: z
    .string()
    .trim()
    .max(253)
    .regex(
      /^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/,
      "Custom domain must be a valid hostname (e.g. portal.agency.com)"
    )
    .or(z.literal(""))
    .nullable()
    .optional(),
  paymentSettings: z
    .object({
      bkash: bdAccountSchema,
      nagad: bdAccountSchema,
      bank: bdAccountSchema,
    })
    .optional(),
  notificationSettings: z
    .object({
      emailEnabled: z.boolean().optional(),
      smsEnabled: z.boolean().optional(),
      inAppEnabled: z.boolean().optional(),
      onDeliverableReady: z.boolean().optional(),
      onApprovalDecision: z.boolean().optional(),
      onAnnotationAdded: z.boolean().optional(),
      onCommentAdded: z.boolean().optional(),
      onInvoiceEvents: z.boolean().optional(),
      agencyAlertPhone: z.string().trim().max(30).optional(),
    })
    .optional(),
});

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 60,
    windowSec: 60,
    keyPrefix: "workspace:settings:get",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const settings = await getWorkspaceSettings(ctx);
    return NextResponse.json({ data: settings }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 20,
    windowSec: 60,
    keyPrefix: "workspace:settings:patch",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireWorkspaceRole(["OWNER", "ADMIN"], req.headers);
    const body: unknown = await req.json();
    const parsed = updateWorkspaceSettingsSchema.parse(body);

    const updated = await updateWorkspaceSettings(ctx, {
      ...parsed,
      customDomain: parsed.customDomain === "" ? null : parsed.customDomain,
    });

    return NextResponse.json({ data: updated }, { status: 200, headers: rl.headers });
  } catch (err) {
    return handleApiError(err);
  }
}
