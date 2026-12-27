import { type InvoiceStatus, type PaymentMethod, Prisma } from "@prisma/client";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { bdManualPaymentDriver, getPaymentAdapter } from "@/lib/adapters/payment";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { db } from "@/lib/db";
import {
  type AuthContext,
  AuthError,
  assertTenantAccess,
  isAgencyRole,
} from "@/lib/rbac";
import { sanitizeBrandColor } from "@/lib/security";
import { logActivity } from "@/modules/audit";
import {
  notifyInvoiceStatusChanged,
  notifyPaymentProofSubmitted,
} from "@/modules/notifications";

export interface CreateInvoiceInput {
  invoiceNumber?: string;
  description?: string | null;
  amount: number;
  currency?: string;
  paymentMethod?: PaymentMethod;
  dueDate: Date | string;
  status?: InvoiceStatus;
}

export interface SubmitBdManualProofInput {
  paymentMethod: PaymentMethod;
  trxId: string;
  proofFileKey?: string | null;
}

export interface VerifyOrRejectInvoiceInput {
  action: "APPROVE" | "REJECT";
  rejectionNote?: string | null;
}

function parseHexToRgb(hex: string) {
  const safe = sanitizeBrandColor(hex);
  const r = parseInt(safe.slice(1, 3), 16) / 255;
  const g = parseInt(safe.slice(3, 5), 16) / 255;
  const b = parseInt(safe.slice(5, 7), 16) / 255;
  return rgb(r, g, b);
}

/**
 * pdf-lib StandardFonts only support WinAnsi characters (0x20-0x7E and subset of Latin-1).
 * Replace non-WinAnsi characters safely so PDF generation never throws encoding errors.
 */
function toPdfSafeText(input: string): string {
  return input
    .replace(/৳/g, "BDT ")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, "|")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function formatMoneyForPdf(amount: number, currency: string): string {
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency.toUpperCase()} ${formatted}`;
}

function formatDateForPdf(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

async function generateNextInvoiceNumber(workspaceId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;

  const existing = await db.invoice.findMany({
    where: {
      workspaceId,
      invoiceNumber: { startsWith: prefix },
    },
    select: { invoiceNumber: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    const suffix = row.invoiceNumber.slice(prefix.length);
    const parsed = parseInt(suffix, 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
}

export async function listProjectInvoices(ctx: AuthContext, projectId: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { id: true, workspaceId: true, clientId: true },
  });

  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const invoices = await db.invoice.findMany({
    where: {
      workspaceId: ctx.workspace.id,
      projectId: project.id,
    },
    orderBy: { createdAt: "desc" },
  });

  const storage = getStorageAdapter();

  const now = Date.now();
  return Promise.all(
    invoices.map(async (inv) => ({
      ...inv,
      status:
        inv.status === "SENT" && inv.dueDate.getTime() < now
          ? ("OVERDUE" as const)
          : inv.status,
      amount: Number(inv.amount),
      proofSignedUrl: inv.proofFileKey
        ? await storage.getDownloadSignedUrl(inv.proofFileKey)
        : null,
      bdInstructions: bdManualPaymentDriver.isManualMethod(inv.paymentMethod)
        ? bdManualPaymentDriver.getInstructions(
            inv.paymentMethod,
            ctx.workspace.paymentSettings
          )
        : null,
    }))
  );
}

export async function listWorkspaceInvoices(ctx: AuthContext) {
  const where: Prisma.InvoiceWhereInput = {
    workspaceId: ctx.workspace.id,
  };

  if (ctx.role === "CLIENT") {
    if (!ctx.clientId) return [];
    where.project = {
      workspaceId: ctx.workspace.id,
      clientId: ctx.clientId,
    };
  }

  const invoices = await db.invoice.findMany({
    where,
    include: {
      project: {
        select: {
          id: true,
          title: true,
          client: {
            select: { id: true, name: true, companyName: true, email: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const storage = getStorageAdapter();

  const now = Date.now();
  return Promise.all(
    invoices.map(async (inv) => ({
      ...inv,
      status:
        inv.status === "SENT" && inv.dueDate.getTime() < now
          ? ("OVERDUE" as const)
          : inv.status,
      amount: Number(inv.amount),
      proofSignedUrl: inv.proofFileKey
        ? await storage.getDownloadSignedUrl(inv.proofFileKey)
        : null,
      bdInstructions: bdManualPaymentDriver.isManualMethod(inv.paymentMethod)
        ? bdManualPaymentDriver.getInstructions(
            inv.paymentMethod,
            ctx.workspace.paymentSettings
          )
        : null,
    }))
  );
}

export async function createInvoice(
  ctx: AuthContext,
  projectId: string,
  input: CreateInvoiceInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      workspaceId: true,
      clientId: true,
      title: true,
      client: { select: { email: true, userId: true, phone: true } },
    },
  });

  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("BAD_REQUEST: Invoice amount must be greater than zero");
  }

  const dueDate =
    input.dueDate instanceof Date ? input.dueDate : new Date(input.dueDate);
  if (Number.isNaN(dueDate.getTime())) {
    throw new Error("BAD_REQUEST: Invalid due date");
  }

  const invoiceNumber =
    input.invoiceNumber?.trim() ||
    (await generateNextInvoiceNumber(ctx.workspace.id));

  const currency = (input.currency?.trim() || "BDT").toUpperCase();
  const paymentMethod: PaymentMethod = input.paymentMethod ?? "BKASH";
  const status: InvoiceStatus = input.status ?? "SENT";

  try {
    const invoice = await db.invoice.create({
      data: {
        workspaceId: ctx.workspace.id,
        projectId: project.id,
        invoiceNumber,
        description: input.description?.trim() || null,
        amount: new Prisma.Decimal(input.amount.toFixed(2)),
        currency,
        paymentMethod,
        status,
        dueDate,
      },
    });

    await logActivity({
      workspaceId: ctx.workspace.id,
      projectId: project.id,
      actorId: ctx.user.id,
      action: "INVOICE_CREATED",
      entityType: "Invoice",
      entityId: invoice.id,
      metadata: {
        invoiceNumber: invoice.invoiceNumber,
        amount: Number(invoice.amount),
        currency: invoice.currency,
        paymentMethod: invoice.paymentMethod,
      },
    });

    if (invoice.status === "SENT" && project.client?.email) {
      void notifyInvoiceStatusChanged({
        workspaceId: ctx.workspace.id,
        workspaceName: ctx.workspace.name,
        projectId: project.id,
        clientEmail: project.client.email,
        clientUserId: project.client.userId,
        clientPhone: project.client.phone,
        invoiceNumber: invoice.invoiceNumber,
        amount: Number(invoice.amount),
        currency: invoice.currency,
        status: "SENT",
      });
    }

    return {
      ...invoice,
      amount: Number(invoice.amount),
      proofSignedUrl: null,
      bdInstructions: bdManualPaymentDriver.isManualMethod(invoice.paymentMethod)
        ? bdManualPaymentDriver.getInstructions(
            invoice.paymentMethod,
            ctx.workspace.paymentSettings
          )
        : null,
    };
  } catch (err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error(
        `CONFLICT: Invoice number ${invoiceNumber} already exists in this workspace`
      );
    }
    throw err;
  }
}

export async function createStripeCheckout(ctx: AuthContext, invoiceId: string) {
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      project: { select: { id: true, workspaceId: true, clientId: true } },
    },
  });

  if (!invoice) {
    throw new Error("NOT_FOUND: Invoice not found");
  }

  assertTenantAccess(ctx, invoice.workspaceId, invoice.project.clientId);

  if (invoice.status === "PAID") {
    throw new Error("CONFLICT: Invoice has already been paid");
  }

  const payment = getPaymentAdapter();
  const session = await payment.createCheckoutSession(
    invoice.id,
    Number(invoice.amount),
    invoice.currency
  );

  await db.invoice.update({
    where: { id: invoice.id },
    data: {
      paymentMethod: "STRIPE",
      stripeSessionId: session.sessionId ?? null,
      status: invoice.status === "DRAFT" ? "SENT" : invoice.status,
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: invoice.project.id,
    actorId: ctx.user.id,
    action: "INVOICE_CHECKOUT_STARTED",
    entityType: "Invoice",
    entityId: invoice.id,
    metadata: {
      invoiceNumber: invoice.invoiceNumber,
      sessionId: session.sessionId ?? null,
      amount: Number(invoice.amount),
      currency: invoice.currency,
    },
  });

  return {
    checkoutUrl: session.checkoutUrl,
    sessionId: session.sessionId ?? null,
    invoiceId: invoice.id,
  };
}

export async function submitBdManualProof(
  ctx: AuthContext,
  invoiceId: string,
  input: SubmitBdManualProofInput
) {
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      project: {
        select: {
          id: true,
          workspaceId: true,
          clientId: true,
          client: { select: { name: true, companyName: true, email: true } },
        },
      },
    },
  });

  if (!invoice) {
    throw new Error("NOT_FOUND: Invoice not found");
  }

  assertTenantAccess(ctx, invoice.workspaceId, invoice.project.clientId);

  if (invoice.status === "PAID") {
    throw new Error("CONFLICT: Invoice has already been paid");
  }

  if (!bdManualPaymentDriver.isManualMethod(input.paymentMethod)) {
    throw new Error(
      "BAD_REQUEST: Payment method must be BKASH, NAGAD, or BANK_TRANSFER"
    );
  }

  const validation = bdManualPaymentDriver.validateTrxId(
    input.paymentMethod,
    input.trxId
  );
  if (!validation.valid) {
    throw new Error(`BAD_REQUEST: ${validation.error ?? "Invalid transaction ID"}`);
  }

  const cleanProofKey = input.proofFileKey?.trim() || null;
  if (
    cleanProofKey &&
    !cleanProofKey.startsWith(`${ctx.workspace.id}/`) &&
    !cleanProofKey.startsWith("/demo-assets/")
  ) {
    throw new Error("BAD_REQUEST: Proof file key does not belong to this workspace");
  }

  const updated = await db.invoice.update({
    where: { id: invoice.id },
    data: {
      paymentMethod: input.paymentMethod,
      trxId: input.trxId.trim(),
      proofFileKey: cleanProofKey ?? invoice.proofFileKey,
      status: "VERIFYING",
      rejectionNote: null,
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: invoice.project.id,
    actorId: ctx.user.id,
    action: "INVOICE_PROOF_SUBMITTED",
    entityType: "Invoice",
    entityId: updated.id,
    metadata: {
      invoiceNumber: updated.invoiceNumber,
      paymentMethod: updated.paymentMethod,
      trxId: updated.trxId,
      hasProofFile: Boolean(updated.proofFileKey),
    },
  });

  void notifyPaymentProofSubmitted({
    workspaceId: ctx.workspace.id,
    workspaceName: ctx.workspace.name,
    projectId: invoice.project.id,
    invoiceNumber: updated.invoiceNumber,
    amount: Number(updated.amount),
    currency: updated.currency,
    paymentMethod: updated.paymentMethod,
    trxId: updated.trxId ?? input.trxId.trim(),
    clientName: invoice.project.client.companyName || invoice.project.client.name,
  });

  const storage = getStorageAdapter();
  return {
    ...updated,
    amount: Number(updated.amount),
    proofSignedUrl: updated.proofFileKey
      ? await storage.getDownloadSignedUrl(updated.proofFileKey)
      : null,
    bdInstructions: bdManualPaymentDriver.isManualMethod(updated.paymentMethod)
      ? bdManualPaymentDriver.getInstructions(
          updated.paymentMethod,
          ctx.workspace.paymentSettings
        )
      : null,
  };
}

export async function sendDraftInvoice(ctx: AuthContext, invoiceId: string) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      project: {
        select: {
          id: true,
          workspaceId: true,
          client: { select: { email: true, userId: true, phone: true } },
        },
      },
    },
  });

  if (!invoice) {
    throw new Error("NOT_FOUND: Invoice not found");
  }
  assertTenantAccess(ctx, invoice.workspaceId);

  if (invoice.status !== "DRAFT") {
    throw new Error("CONFLICT: Only DRAFT invoices can be sent");
  }

  const updated = await db.invoice.update({
    where: { id: invoice.id },
    data: { status: "SENT" },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: invoice.project.id,
    actorId: ctx.user.id,
    action: "INVOICE_SENT",
    entityType: "Invoice",
    entityId: updated.id,
    metadata: { invoiceNumber: updated.invoiceNumber },
  });

  if (invoice.project.client?.email) {
    void notifyInvoiceStatusChanged({
      workspaceId: ctx.workspace.id,
      workspaceName: ctx.workspace.name,
      projectId: invoice.project.id,
      clientEmail: invoice.project.client.email,
      clientUserId: invoice.project.client.userId,
      clientPhone: invoice.project.client.phone,
      invoiceNumber: updated.invoiceNumber,
      amount: Number(updated.amount),
      currency: updated.currency,
      status: "SENT",
    });
  }

  return { ...updated, amount: Number(updated.amount) };
}

export async function verifyOrRejectInvoice(
  ctx: AuthContext,
  invoiceId: string,
  input: VerifyOrRejectInvoiceInput
) {
  if (ctx.role !== "OWNER" && ctx.role !== "ADMIN") {
    throw new AuthError(
      "Forbidden: only OWNER or ADMIN can verify or reject invoice payments",
      403,
      "FORBIDDEN"
    );
  }

  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      project: {
        select: {
          id: true,
          workspaceId: true,
          clientId: true,
          client: { select: { email: true, userId: true, phone: true } },
        },
      },
    },
  });

  if (!invoice) {
    throw new Error("NOT_FOUND: Invoice not found");
  }

  assertTenantAccess(ctx, invoice.workspaceId);

  if (input.action === "APPROVE") {
    const updated = await db.invoice.update({
      where: { id: invoice.id },
      data: {
        status: "PAID",
        paidAt: new Date(),
        rejectionNote: null,
      },
    });

    await logActivity({
      workspaceId: ctx.workspace.id,
      projectId: invoice.project.id,
      actorId: ctx.user.id,
      action: "INVOICE_MARKED_PAID",
      entityType: "Invoice",
      entityId: updated.id,
      metadata: {
        invoiceNumber: updated.invoiceNumber,
        amount: Number(updated.amount),
        currency: updated.currency,
        paymentMethod: updated.paymentMethod,
        trxId: updated.trxId,
      },
    });

    if (invoice.project.client?.email) {
      void notifyInvoiceStatusChanged({
        workspaceId: ctx.workspace.id,
        workspaceName: ctx.workspace.name,
        projectId: invoice.project.id,
        clientEmail: invoice.project.client.email,
        clientUserId: invoice.project.client.userId,
        clientPhone: invoice.project.client.phone,
        invoiceNumber: updated.invoiceNumber,
        amount: Number(updated.amount),
        currency: updated.currency,
        status: "PAID",
      });
    }

    return {
      ...updated,
      amount: Number(updated.amount),
    };
  }

  // REJECT path -> move back to SENT with rejectionNote
  const note =
    input.rejectionNote?.trim() ||
    "Payment proof could not be verified. Please double-check your TrxID and resubmit.";

  const updated = await db.invoice.update({
    where: { id: invoice.id },
    data: {
      status: "SENT",
      paidAt: null,
      rejectionNote: note,
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: invoice.project.id,
    actorId: ctx.user.id,
    action: "INVOICE_PAYMENT_REJECTED",
    entityType: "Invoice",
    entityId: updated.id,
    metadata: {
      invoiceNumber: updated.invoiceNumber,
      rejectionNote: note,
    },
  });

  if (invoice.project.client?.email) {
    void notifyInvoiceStatusChanged({
      workspaceId: ctx.workspace.id,
      workspaceName: ctx.workspace.name,
      projectId: invoice.project.id,
      clientEmail: invoice.project.client.email,
      clientUserId: invoice.project.client.userId,
      clientPhone: invoice.project.client.phone,
      invoiceNumber: updated.invoiceNumber,
      amount: Number(updated.amount),
      currency: updated.currency,
      status: "REJECTED",
      rejectionNote: note,
    });
  }

  return {
    ...updated,
    amount: Number(updated.amount),
  };
}

/**
 * Webhook settlement handler (called after strict payment adapter signature verification).
 */
export async function markInvoicePaidFromWebhook(
  invoiceId: string,
  stripeSessionId?: string | null
) {
  const invoice = await db.invoice.findFirst({
    where: {
      OR: [
        { id: invoiceId },
        ...(stripeSessionId ? [{ stripeSessionId }] : []),
      ],
    },
    include: {
      project: {
        select: {
          id: true,
          client: { select: { email: true, userId: true, phone: true } },
        },
      },
      workspace: {
        include: {
          members: {
            where: { role: { in: ["OWNER", "ADMIN"] } },
            orderBy: { createdAt: "asc" },
            take: 1,
          },
        },
      },
    },
  });

  if (!invoice) {
    throw new Error("NOT_FOUND: Invoice not found for webhook event");
  }

  if (invoice.status === "PAID") {
    return { ...invoice, amount: Number(invoice.amount), alreadyPaid: true };
  }

  const updated = await db.invoice.update({
    where: { id: invoice.id },
    data: {
      status: "PAID",
      paidAt: new Date(),
      stripeSessionId: stripeSessionId ?? invoice.stripeSessionId,
      rejectionNote: null,
    },
  });

  if (invoice.project.client?.email) {
    void notifyInvoiceStatusChanged({
      workspaceId: invoice.workspaceId,
      workspaceName: invoice.workspace.name,
      projectId: invoice.project.id,
      clientEmail: invoice.project.client.email,
      clientUserId: invoice.project.client.userId,
      clientPhone: invoice.project.client.phone,
      invoiceNumber: updated.invoiceNumber,
      amount: Number(updated.amount),
      currency: updated.currency,
      status: "PAID",
    });
  }

  const actorId = invoice.workspace.members[0]?.userId;
  if (actorId) {
    await logActivity({
      workspaceId: invoice.workspaceId,
      projectId: invoice.projectId,
      actorId,
      action: "INVOICE_PAID_STRIPE",
      entityType: "Invoice",
      entityId: updated.id,
      metadata: {
        invoiceNumber: updated.invoiceNumber,
        amount: Number(updated.amount),
        currency: updated.currency,
        stripeSessionId: updated.stripeSessionId,
      },
    });
  }

  return { ...updated, amount: Number(updated.amount), alreadyPaid: false };
}

/**
 * Generates a clean, editorial A4 PDF invoice buffer using pdf-lib.
 */
export async function generateInvoicePdfBuffer(
  ctx: AuthContext,
  invoiceId: string
): Promise<{ buffer: Uint8Array; fileName: string }> {
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
          customDomain: true,
          brandColor: true,
        },
      },
      project: {
        select: {
          id: true,
          title: true,
          clientId: true,
          client: {
            select: {
              name: true,
              companyName: true,
              email: true,
              phone: true,
            },
          },
        },
      },
    },
  });

  if (!invoice) {
    throw new Error("NOT_FOUND: Invoice not found");
  }

  assertTenantAccess(ctx, invoice.workspaceId, invoice.project.clientId);

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

  const accentColor = parseHexToRgb(invoice.workspace.brandColor);
  const ink = rgb(0.11, 0.12, 0.14);
  const muted = rgb(0.42, 0.45, 0.49);
  const border = rgb(0.86, 0.87, 0.89);
  const surface = rgb(0.97, 0.97, 0.96);

  const margin = 48;

  // Top editorial accent rule
  page.drawRectangle({
    x: 0,
    y: height - 10,
    width,
    height: 10,
    color: accentColor,
  });

  // Workspace Brand Header
  page.drawText(toPdfSafeText(invoice.workspace.name), {
    x: margin,
    y: height - 66,
    size: 22,
    font: fontSerifBold,
    color: ink,
  });

  const subBrand = invoice.workspace.customDomain || `${invoice.workspace.slug}.nodly.app`;
  page.drawText(toPdfSafeText(subBrand), {
    x: margin,
    y: height - 84,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });

  // Right-side INVOICE label & number
  const invoiceLabel = "INVOICE";
  const labelWidth = fontBold.widthOfTextAtSize(invoiceLabel, 11);
  page.drawText(invoiceLabel, {
    x: width - margin - labelWidth,
    y: height - 58,
    size: 11,
    font: fontBold,
    color: accentColor,
  });

  const invNumText = toPdfSafeText(invoice.invoiceNumber);
  const invNumWidth = fontBold.widthOfTextAtSize(invNumText, 16);
  page.drawText(invNumText, {
    x: width - margin - invNumWidth,
    y: height - 78,
    size: 16,
    font: fontBold,
    color: ink,
  });

  // Status Stamp (PAID vs DUE / VERIFYING)
  const isPaid = invoice.status === "PAID";
  const stampText = isPaid
    ? "PAID"
    : invoice.status === "VERIFYING"
      ? "VERIFYING"
      : "DUE";
  const stampColor = isPaid
    ? rgb(0.06, 0.46, 0.36)
    : invoice.status === "VERIFYING"
      ? rgb(0.71, 0.43, 0.04)
      : rgb(0.72, 0.16, 0.16);

  const stampW = fontBold.widthOfTextAtSize(stampText, 10) + 22;
  const stampX = width - margin - stampW;
  const stampY = height - 114;

  page.drawRectangle({
    x: stampX,
    y: stampY,
    width: stampW,
    height: 22,
    borderColor: stampColor,
    borderWidth: 1.5,
  });
  page.drawText(stampText, {
    x: stampX + 11,
    y: stampY + 7,
    size: 10,
    font: fontBold,
    color: stampColor,
  });

  // Divider line
  page.drawLine({
    start: { x: margin, y: height - 134 },
    end: { x: width - margin, y: height - 134 },
    thickness: 1,
    color: border,
  });

  // Bill To & Dates two-column metadata block
  let y = height - 166;
  page.drawText("BILL TO", {
    x: margin,
    y,
    size: 8.5,
    font: fontBold,
    color: muted,
  });

  page.drawText("INVOICE DETAILS", {
    x: width / 2 + 24,
    y,
    size: 8.5,
    font: fontBold,
    color: muted,
  });

  y -= 18;
  page.drawText(toPdfSafeText(invoice.project.client.name), {
    x: margin,
    y,
    size: 12,
    font: fontBold,
    color: ink,
  });

  page.drawText(`Issue Date:  ${formatDateForPdf(invoice.createdAt)}`, {
    x: width / 2 + 24,
    y,
    size: 10,
    font: fontRegular,
    color: ink,
  });

  y -= 16;
  if (invoice.project.client.companyName) {
    page.drawText(toPdfSafeText(invoice.project.client.companyName), {
      x: margin,
      y,
      size: 10,
      font: fontRegular,
      color: ink,
    });
  }
  page.drawText(`Due Date:    ${formatDateForPdf(invoice.dueDate)}`, {
    x: width / 2 + 24,
    y,
    size: 10,
    font: fontRegular,
    color: ink,
  });

  y -= 15;
  page.drawText(toPdfSafeText(invoice.project.client.email), {
    x: margin,
    y,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });
  if (invoice.paidAt) {
    page.drawText(`Paid Date:   ${formatDateForPdf(invoice.paidAt)}`, {
      x: width / 2 + 24,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0.06, 0.46, 0.36),
    });
  }

  y -= 15;
  if (invoice.project.client.phone) {
    page.drawText(toPdfSafeText(invoice.project.client.phone), {
      x: margin,
      y,
      size: 9.5,
      font: fontRegular,
      color: muted,
    });
  }

  // Project context bar
  y -= 30;
  page.drawRectangle({
    x: margin,
    y: y - 24,
    width: width - margin * 2,
    height: 36,
    color: surface,
    borderColor: border,
    borderWidth: 0.8,
  });
  page.drawText("PROJECT", {
    x: margin + 14,
    y: y - 2,
    size: 8,
    font: fontBold,
    color: muted,
  });
  page.drawText(toPdfSafeText(invoice.project.title), {
    x: margin + 14,
    y: y - 16,
    size: 11,
    font: fontBold,
    color: ink,
  });

  // Line Item Table Header
  y -= 64;
  page.drawRectangle({
    x: margin,
    y: y - 8,
    width: width - margin * 2,
    height: 26,
    color: ink,
  });
  page.drawText("DESCRIPTION", {
    x: margin + 14,
    y: y + 1,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  const amountHdr = "AMOUNT";
  const amountHdrW = fontBold.widthOfTextAtSize(amountHdr, 8.5);
  page.drawText(amountHdr, {
    x: width - margin - 14 - amountHdrW,
    y: y + 1,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // Line Item Row (wrap description neatly)
  const descRaw =
    invoice.description?.trim() || `Services rendered for ${invoice.project.title}`;
  const descSafe = toPdfSafeText(descRaw);
  const words = descSafe.split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";
  const maxDescWidth = width - margin * 2 - 170;

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (fontRegular.widthOfTextAtSize(candidate, 10.5) <= maxDescWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);

  const rowHeight = Math.max(46, lines.length * 16 + 24);
  const rowBottom = y - 8 - rowHeight;
  page.drawRectangle({
    x: margin,
    y: rowBottom,
    width: width - margin * 2,
    height: rowHeight,
    borderColor: border,
    borderWidth: 0.8,
  });

  lines.forEach((line, idx) => {
    page.drawText(line, {
      x: margin + 14,
      y: y - 26 - idx * 15,
      size: 10.5,
      font: fontRegular,
      color: ink,
    });
  });

  const amountFormatted = formatMoneyForPdf(Number(invoice.amount), invoice.currency);
  const amountWidth = fontBold.widthOfTextAtSize(amountFormatted, 11.5);
  page.drawText(amountFormatted, {
    x: width - margin - 14 - amountWidth,
    y: y - 26,
    size: 11.5,
    font: fontBold,
    color: ink,
  });

  // Total Box
  let totalY = rowBottom - 36;
  page.drawLine({
    start: { x: width - margin - 210, y: totalY + 18 },
    end: { x: width - margin, y: totalY + 18 },
    thickness: 1.5,
    color: accentColor,
  });
  page.drawText("TOTAL", {
    x: width - margin - 210,
    y: totalY,
    size: 11,
    font: fontBold,
    color: muted,
  });
  const totalWidth = fontBold.widthOfTextAtSize(amountFormatted, 14);
  page.drawText(amountFormatted, {
    x: width - margin - totalWidth,
    y: totalY,
    size: 14,
    font: fontBold,
    color: ink,
  });

  // Payment Method & Transaction Reference Card
  totalY -= 54;
  const paymentBoxHeight = invoice.trxId ? 76 : 56;
  page.drawRectangle({
    x: margin,
    y: totalY - paymentBoxHeight + 18,
    width: width - margin * 2,
    height: paymentBoxHeight,
    color: surface,
    borderColor: border,
    borderWidth: 0.8,
  });

  page.drawText("PAYMENT METHOD & SETTLEMENT", {
    x: margin + 14,
    y: totalY,
    size: 8.5,
    font: fontBold,
    color: muted,
  });

  page.drawText(`Method: ${invoice.paymentMethod.replace("_", " ")}`, {
    x: margin + 14,
    y: totalY - 18,
    size: 10.5,
    font: fontBold,
    color: ink,
  });

  if (invoice.trxId) {
    page.drawText(`Transaction ID (TrxID): ${toPdfSafeText(invoice.trxId)}`, {
      x: margin + 14,
      y: totalY - 36,
      size: 10,
      font: fontRegular,
      color: ink,
    });
  }

  // Editorial Footer
  page.drawLine({
    start: { x: margin, y: 68 },
    end: { x: width - margin, y: 68 },
    thickness: 0.8,
    color: border,
  });
  page.drawText(
    toPdfSafeText(
      `Generated via Nodly Client Portal for ${invoice.workspace.name} | Immutable Billing Record`
    ),
    {
      x: margin,
      y: 50,
      size: 8.5,
      font: fontRegular,
      color: muted,
    }
  );

  const pdfBytes = await pdfDoc.save();
  const safeFileName = `${invoice.invoiceNumber.replace(/[^a-zA-Z0-9._-]/g, "-")}.pdf`;
  return { buffer: pdfBytes, fileName: safeFileName };
}
