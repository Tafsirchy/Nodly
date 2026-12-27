import { getEmailAdapter } from "@/lib/adapters/email";
import { getSmsAdapter } from "@/lib/adapters/sms";
import { db } from "@/lib/db";
import { renderNodlyEmail } from "@/lib/email-templates";
import { getEnv } from "@/lib/env";
import type { AuthContext } from "@/lib/rbac";
import { sanitizeBrandColor } from "@/lib/security";

export interface WorkspaceNotificationSettings {
  emailEnabled: boolean;
  smsEnabled: boolean;
  inAppEnabled: boolean;
  onDeliverableReady: boolean;
  onApprovalDecision: boolean;
  onAnnotationAdded: boolean;
  onCommentAdded: boolean;
  onInvoiceEvents: boolean;
  agencyAlertPhone: string;
}

export const DEFAULT_NOTIFICATION_SETTINGS: WorkspaceNotificationSettings = {
  emailEnabled: true,
  smsEnabled: true,
  inAppEnabled: true,
  onDeliverableReady: true,
  onApprovalDecision: true,
  onAnnotationAdded: true,
  onCommentAdded: true,
  onInvoiceEvents: true,
  agencyAlertPhone: "",
};

export function parseNotificationSettings(raw: unknown): WorkspaceNotificationSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  const o = raw as Record<string, unknown>;
  const bool = (k: keyof WorkspaceNotificationSettings, fb: boolean) =>
    typeof o[k] === "boolean" ? (o[k] as boolean) : fb;
  return {
    emailEnabled: bool("emailEnabled", true),
    smsEnabled: bool("smsEnabled", true),
    inAppEnabled: bool("inAppEnabled", true),
    onDeliverableReady: bool("onDeliverableReady", true),
    onApprovalDecision: bool("onApprovalDecision", true),
    onAnnotationAdded: bool("onAnnotationAdded", true),
    onCommentAdded: bool("onCommentAdded", true),
    onInvoiceEvents: bool("onInvoiceEvents", true),
    agencyAlertPhone: typeof o.agencyAlertPhone === "string" ? o.agencyAlertPhone.trim() : "",
  };
}

function appUrl(path: string): string {
  return `${getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}${path}`;
}

async function getWorkspaceMeta(workspaceId: string) {
  const ws = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { name: true, brandColor: true, notificationSettings: true },
  });
  return {
    name: ws?.name ?? "Nodly Workspace",
    brandColor: sanitizeBrandColor(ws?.brandColor),
    prefs: parseNotificationSettings(ws?.notificationSettings),
  };
}

async function getAgencyRecipients(workspaceId: string, roles: ("OWNER" | "ADMIN" | "MEMBER")[]) {
  const members = await db.workspaceMember.findMany({
    where: { workspaceId, role: { in: roles } },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  return members.map((m) => m.user);
}

async function createInAppNotifications(params: {
  workspaceId: string;
  userIds: string[];
  type: string;
  title: string;
  body: string;
  linkUrl?: string;
}) {
  const uniqueIds = Array.from(new Set(params.userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;
  await db.notification.createMany({
    data: uniqueIds.map((userId) => ({
      workspaceId: params.workspaceId,
      userId,
      type: params.type,
      title: params.title,
      body: params.body,
      linkUrl: params.linkUrl ?? null,
    })),
  });
}

// ============================================================================
// IN-APP NOTIFICATION QUERIES (Used by Bell Popover & API)
// ============================================================================

export async function listUserNotifications(ctx: AuthContext, limit = 15, page = 1) {
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  const safePage = Math.max(1, Math.floor(page));
  const skip = (safePage - 1) * safeLimit;

  const [items, unreadCount, total] = await Promise.all([
    db.notification.findMany({
      where: {
        workspaceId: ctx.workspace.id,
        userId: ctx.user.id,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: safeLimit,
    }),
    db.notification.count({
      where: {
        workspaceId: ctx.workspace.id,
        userId: ctx.user.id,
        isRead: false,
      },
    }),
    db.notification.count({
      where: {
        workspaceId: ctx.workspace.id,
        userId: ctx.user.id,
      },
    }),
  ]);

  return {
    items,
    unreadCount,
    total,
    page: safePage,
    pageSize: safeLimit,
    hasMore: skip + items.length < total,
  };
}

export async function markNotificationsRead(ctx: AuthContext, notificationId?: string) {
  const now = new Date();
  if (notificationId) {
    await db.notification.updateMany({
      where: {
        id: notificationId,
        workspaceId: ctx.workspace.id,
        userId: ctx.user.id,
      },
      data: { isRead: true, readAt: now },
    });
  } else {
    await db.notification.updateMany({
      where: {
        workspaceId: ctx.workspace.id,
        userId: ctx.user.id,
        isRead: false,
      },
      data: { isRead: true, readAt: now },
    });
  }
  return { ok: true };
}

// ============================================================================
// MULTI-CHANNEL LIFECYCLE DISPATCHERS (In-App + Editorial HTML Email + SMS)
// ============================================================================

export async function notifyDeliverableReadyForReview(params: {
  workspaceId: string;
  workspaceName: string;
  projectId: string;
  projectTitle: string;
  clientEmail: string;
  clientUserId?: string | null;
  clientPhone?: string | null;
  deliverableTitle: string;
  deliverableId?: string;
  versionNumber: number;
}): Promise<void> {
  try {
    const meta = await getWorkspaceMeta(params.workspaceId);
    if (!meta.prefs.onDeliverableReady) return;

    const portalPath = `/portal/projects/${params.projectId}?tab=deliverables${
      params.deliverableId ? `&deliverable=${params.deliverableId}` : ""
    }`;

    if (meta.prefs.inAppEnabled && params.clientUserId) {
      await createInAppNotifications({
        workspaceId: params.workspaceId,
        userIds: [params.clientUserId],
        type: "DELIVERABLE_IN_REVIEW",
        title: `${params.deliverableTitle} (V${params.versionNumber}) ready for review`,
        body: `Review artwork, drop visual pins, or give the Nod on ${params.projectTitle}.`,
        linkUrl: portalPath,
      });
    }

    if (meta.prefs.emailEnabled) {
      const html = renderNodlyEmail({
        workspaceName: meta.name,
        brandColor: meta.brandColor,
        preheader: `${params.deliverableTitle} V${params.versionNumber} is ready for your review.`,
        statusBadge: { label: `Version ${params.versionNumber} · In Review`, tone: "review" },
        heading: `${params.deliverableTitle} is ready for your Nod`,
        intro: `A new deliverable version has been published on ${params.projectTitle}. Click directly on the artwork to drop pin-point feedback, compare against previous versions, or approve and lock it.`,
        metaRows: [
          { label: "Project", value: params.projectTitle },
          { label: "Deliverable", value: params.deliverableTitle },
          { label: "Version", value: `V${params.versionNumber}`, mono: true },
        ],
        cta: { label: "Review in Client Portal", url: appUrl(portalPath), style: "accent" },
      });
      await getEmailAdapter().sendNotification(
        params.clientEmail,
        `[${meta.name}] Ready for review: ${params.deliverableTitle} (V${params.versionNumber})`,
        html
      );
    }

    if (meta.prefs.smsEnabled && params.clientPhone) {
      await getSmsAdapter().sendSms(
        params.clientPhone,
        `${meta.name}: "${params.deliverableTitle}" (V${params.versionNumber}) is ready for review on ${params.projectTitle}. Open portal: ${appUrl(portalPath)}`
      );
    }
  } catch (err) {
    console.warn("[Notification] Deliverable ready dispatch failed:", err);
  }
}

export async function notifyApprovalDecision(params: {
  workspaceId: string;
  workspaceName: string;
  projectId: string;
  projectTitle: string;
  deliverableTitle: string;
  deliverableId?: string;
  versionNumber: number;
  reviewerName: string;
  decision: "APPROVED" | "CHANGES_REQUESTED";
  reason?: string | null;
}): Promise<void> {
  try {
    const meta = await getWorkspaceMeta(params.workspaceId);
    if (!meta.prefs.onApprovalDecision) return;

    const admins = await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN", "MEMBER"]);
    const isApproved = params.decision === "APPROVED";
    const linkPath = `/projects/${params.projectId}?tab=deliverables${
      params.deliverableId ? `&deliverable=${params.deliverableId}` : ""
    }`;

    if (meta.prefs.inAppEnabled) {
      await createInAppNotifications({
        workspaceId: params.workspaceId,
        userIds: admins.map((u) => u.id),
        type: isApproved ? "DELIVERABLE_APPROVED" : "REVISION_REQUESTED",
        title: isApproved
          ? `Approved & Locked: ${params.deliverableTitle} (V${params.versionNumber})`
          : `Revision requested on ${params.deliverableTitle} (V${params.versionNumber})`,
        body: params.reason
          ? `${params.reviewerName}: "${params.reason}"`
          : `${params.reviewerName} submitted a decision on ${params.projectTitle}.`,
        linkUrl: linkPath,
      });
    }

    if (meta.prefs.emailEnabled) {
      const adminEmails = Array.from(
        new Set(
          (await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN"])).map((u) => u.email)
        )
      );
      const html = renderNodlyEmail({
        workspaceName: meta.name,
        brandColor: meta.brandColor,
        preheader: isApproved
          ? `${params.reviewerName} approved ${params.deliverableTitle}.`
          : `${params.reviewerName} requested revisions on ${params.deliverableTitle}.`,
        statusBadge: isApproved
          ? { label: "Approved & Locked", tone: "approved" }
          : { label: "Revision Requested", tone: "revision" },
        heading: isApproved
          ? `${params.reviewerName} gave the Nod`
          : `${params.reviewerName} requested a revision`,
        intro: isApproved
          ? `${params.deliverableTitle} (V${params.versionNumber}) is now permanently locked and signed off in your audit trail.`
          : `The client requested changes on ${params.deliverableTitle} (V${params.versionNumber}). The project revision counter has been updated automatically.`,
        quote: params.reason,
        metaRows: [
          { label: "Project", value: params.projectTitle },
          { label: "Deliverable", value: `${params.deliverableTitle} (V${params.versionNumber})` },
          { label: "Reviewer", value: params.reviewerName },
        ],
        cta: { label: "Open Project Workspace", url: appUrl(linkPath), style: "ink" },
      });
      await Promise.all(
        adminEmails.map((to) =>
          getEmailAdapter().sendNotification(
            to,
            isApproved
              ? `[${meta.name}] Approved: ${params.deliverableTitle} (V${params.versionNumber})`
              : `[${meta.name}] Revision Requested: ${params.deliverableTitle}`,
            html
          )
        )
      );
    }

    if (meta.prefs.smsEnabled && meta.prefs.agencyAlertPhone) {
      await getSmsAdapter().sendSms(
        meta.prefs.agencyAlertPhone,
        `${meta.name}: ${params.reviewerName} ${
          isApproved ? "APPROVED & LOCKED" : "requested a revision on"
        } "${params.deliverableTitle}" (V${params.versionNumber}).`
      );
    }
  } catch (err) {
    console.warn("[Notification] Approval dispatch failed:", err);
  }
}

export async function notifyVisualAnnotationAdded(params: {
  workspaceId: string;
  projectId: string;
  projectTitle: string;
  deliverableId: string;
  deliverableTitle: string;
  versionNumber: number;
  authorId: string;
  authorName: string;
  authorIsClient: boolean;
  clientUserId?: string | null;
  clientEmail?: string | null;
  content: string;
  xPercent: number;
  yPercent: number;
}): Promise<void> {
  try {
    const meta = await getWorkspaceMeta(params.workspaceId);
    if (!meta.prefs.onAnnotationAdded) return;

    if (params.authorIsClient) {
      const team = await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN", "MEMBER"]);
      const link = `/projects/${params.projectId}?tab=deliverables&deliverable=${params.deliverableId}`;
      if (meta.prefs.inAppEnabled) {
        await createInAppNotifications({
          workspaceId: params.workspaceId,
          userIds: team.filter((u) => u.id !== params.authorId).map((u) => u.id),
          type: "ANNOTATION_CREATED",
          title: `New visual pin on ${params.deliverableTitle} (V${params.versionNumber})`,
          body: `${params.authorName} pinned (${Math.round(params.xPercent)}%, ${Math.round(params.yPercent)}%): "${params.content.slice(0, 100)}"`,
          linkUrl: link,
        });
      }
      if (meta.prefs.emailEnabled) {
        const owners = await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN"]);
        const html = renderNodlyEmail({
          workspaceName: meta.name,
          brandColor: meta.brandColor,
          preheader: `${params.authorName} dropped a pin on ${params.deliverableTitle}.`,
          statusBadge: { label: "New Visual Pin", tone: "review" },
          heading: `New feedback pinned on ${params.deliverableTitle}`,
          intro: `${params.authorName} dropped a visual coordinate pin on V${params.versionNumber} of ${params.projectTitle}.`,
          quote: params.content,
          metaRows: [
            { label: "Deliverable", value: `${params.deliverableTitle} (V${params.versionNumber})` },
            {
              label: "Coordinates",
              value: `${Math.round(params.xPercent)}%, ${Math.round(params.yPercent)}%`,
              mono: true,
            },
          ],
          cta: { label: "View Pin on Canvas", url: appUrl(link), style: "ink" },
        });
        await Promise.all(
          owners.map((o) =>
            getEmailAdapter().sendNotification(
              o.email,
              `[${meta.name}] Visual pin on ${params.deliverableTitle} (V${params.versionNumber})`,
              html
            )
          )
        );
      }
    } else if (params.clientUserId || params.clientEmail) {
      const link = `/portal/projects/${params.projectId}?tab=deliverables&deliverable=${params.deliverableId}`;
      if (meta.prefs.inAppEnabled && params.clientUserId) {
        await createInAppNotifications({
          workspaceId: params.workspaceId,
          userIds: [params.clientUserId],
          type: "ANNOTATION_CREATED",
          title: `${params.authorName} added a note on ${params.deliverableTitle}`,
          body: params.content.slice(0, 120),
          linkUrl: link,
        });
      }
    }
  } catch (err) {
    console.warn("[Notification] Annotation dispatch failed:", err);
  }
}

export async function notifyClientCommentAdded(params: {
  workspaceId: string;
  projectId: string;
  projectTitle: string;
  authorId: string;
  authorName: string;
  authorIsClient: boolean;
  visibility: "CLIENT" | "INTERNAL";
  clientUserId?: string | null;
  clientEmail?: string | null;
  body: string;
}): Promise<void> {
  try {
    const meta = await getWorkspaceMeta(params.workspaceId);
    if (!meta.prefs.onCommentAdded) return;

    // INTERNAL comments notify ONLY agency team in-app, NEVER the client!
    if (params.visibility === "INTERNAL") {
      if (!meta.prefs.inAppEnabled) return;
      const team = await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN", "MEMBER"]);
      await createInAppNotifications({
        workspaceId: params.workspaceId,
        userIds: team.filter((u) => u.id !== params.authorId).map((u) => u.id),
        type: "INTERNAL_COMMENT",
        title: `Internal note on ${params.projectTitle}`,
        body: `${params.authorName}: ${params.body.slice(0, 120)}`,
        linkUrl: `/projects/${params.projectId}?tab=discussion`,
      });
      return;
    }

    if (params.authorIsClient) {
      const team = await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN", "MEMBER"]);
      const link = `/projects/${params.projectId}?tab=discussion`;
      if (meta.prefs.inAppEnabled) {
        await createInAppNotifications({
          workspaceId: params.workspaceId,
          userIds: team.map((u) => u.id),
          type: "CLIENT_COMMENT",
          title: `New message from ${params.authorName}`,
          body: params.body.slice(0, 120),
          linkUrl: link,
        });
      }
      if (meta.prefs.emailEnabled) {
        const owners = await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN"]);
        const html = renderNodlyEmail({
          workspaceName: meta.name,
          brandColor: meta.brandColor,
          preheader: `${params.authorName} commented on ${params.projectTitle}.`,
          statusBadge: { label: "Client Message", tone: "review" },
          heading: `New comment on ${params.projectTitle}`,
          intro: `${params.authorName} posted a message in the project discussion thread:`,
          quote: params.body,
          cta: { label: "Reply in Workspace", url: appUrl(link), style: "ink" },
        });
        await Promise.all(
          owners.map((o) =>
            getEmailAdapter().sendNotification(
              o.email,
              `[${meta.name}] ${params.authorName} commented on ${params.projectTitle}`,
              html
            )
          )
        );
      }
    } else {
      const link = `/portal/projects/${params.projectId}?tab=discussion`;
      if (meta.prefs.inAppEnabled && params.clientUserId) {
        await createInAppNotifications({
          workspaceId: params.workspaceId,
          userIds: [params.clientUserId],
          type: "AGENCY_COMMENT",
          title: `Update on ${params.projectTitle}`,
          body: `${params.authorName}: ${params.body.slice(0, 120)}`,
          linkUrl: link,
        });
      }
      if (meta.prefs.emailEnabled && params.clientEmail) {
        const html = renderNodlyEmail({
          workspaceName: meta.name,
          brandColor: meta.brandColor,
          preheader: `${params.authorName} posted an update on ${params.projectTitle}.`,
          statusBadge: { label: "Project Update", tone: "review" },
          heading: `New update on ${params.projectTitle}`,
          intro: `${params.authorName} from ${meta.name} shared a message with you:`,
          quote: params.body,
          cta: { label: "View & Reply in Portal", url: appUrl(link), style: "accent" },
        });
        await getEmailAdapter().sendNotification(
          params.clientEmail,
          `[${meta.name}] Update on ${params.projectTitle}`,
          html
        );
      }
    }
  } catch (err) {
    console.warn("[Notification] Comment dispatch failed:", err);
  }
}

export async function notifyPaymentProofSubmitted(params: {
  workspaceId: string;
  workspaceName: string;
  projectId: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  trxId: string;
  clientName: string;
}): Promise<void> {
  try {
    const meta = await getWorkspaceMeta(params.workspaceId);
    if (!meta.prefs.onInvoiceEvents) return;

    const owners = await getAgencyRecipients(params.workspaceId, ["OWNER", "ADMIN"]);
    const link = `/dashboard`;

    if (meta.prefs.inAppEnabled) {
      await createInAppNotifications({
        workspaceId: params.workspaceId,
        userIds: owners.map((o) => o.id),
        type: "INVOICE_PROOF_SUBMITTED",
        title: `${params.paymentMethod} proof submitted · ${params.invoiceNumber}`,
        body: `${params.clientName} submitted TrxID ${params.trxId} (${params.currency} ${params.amount.toLocaleString()}).`,
        linkUrl: link,
      });
    }

    if (meta.prefs.emailEnabled) {
      const html = renderNodlyEmail({
        workspaceName: meta.name,
        brandColor: meta.brandColor,
        preheader: `${params.clientName} submitted ${params.paymentMethod} payment proof for ${params.invoiceNumber}.`,
        statusBadge: { label: "Pending Verification", tone: "revision" },
        heading: `Verify ${params.paymentMethod} payment for ${params.invoiceNumber}`,
        intro: `${params.clientName} submitted local transfer proof. Confirm the TrxID against your merchant account to issue an instant PDF receipt.`,
        metaRows: [
          { label: "Invoice", value: params.invoiceNumber, mono: true },
          { label: "Amount", value: `${params.currency} ${params.amount.toLocaleString()}`, mono: true },
          { label: "Channel", value: params.paymentMethod },
          { label: "Transaction ID", value: params.trxId, mono: true },
        ],
        cta: { label: "Verify in 1 Click", url: appUrl(link), style: "accent" },
      });
      await Promise.all(
        owners.map((o) =>
          getEmailAdapter().sendNotification(
            o.email,
            `[${meta.name}] Verify ${params.paymentMethod} proof · ${params.invoiceNumber}`,
            html
          )
        )
      );
    }

    if (meta.prefs.smsEnabled && meta.prefs.agencyAlertPhone) {
      await getSmsAdapter().sendSms(
        meta.prefs.agencyAlertPhone,
        `${meta.name}: ${params.clientName} submitted ${params.paymentMethod} TrxID ${params.trxId} (${params.currency} ${params.amount}) for ${params.invoiceNumber}.`
      );
    }
  } catch (err) {
    console.warn("[Notification] Proof submitted dispatch failed:", err);
  }
}

export async function notifyInvoiceStatusChanged(params: {
  workspaceId?: string;
  workspaceName: string;
  projectId: string;
  clientEmail: string;
  clientUserId?: string | null;
  clientPhone?: string | null;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: "SENT" | "PAID" | "REJECTED";
  rejectionNote?: string | null;
}): Promise<void> {
  try {
    const meta = params.workspaceId
      ? await getWorkspaceMeta(params.workspaceId)
      : {
          name: params.workspaceName,
          brandColor: "#0F766E",
          prefs: { ...DEFAULT_NOTIFICATION_SETTINGS },
        };
    if (!meta.prefs.onInvoiceEvents) return;

    const portalPath = `/portal/projects/${params.projectId}?tab=invoices`;
    const formattedAmt = `${params.currency} ${params.amount.toLocaleString()}`;

    if (meta.prefs.inAppEnabled && params.workspaceId && params.clientUserId) {
      await createInAppNotifications({
        workspaceId: params.workspaceId,
        userIds: [params.clientUserId],
        type:
          params.status === "PAID"
            ? "INVOICE_PAID"
            : params.status === "REJECTED"
              ? "INVOICE_REJECTED"
              : "INVOICE_SENT",
        title:
          params.status === "PAID"
            ? `Payment confirmed · ${params.invoiceNumber}`
            : params.status === "REJECTED"
              ? `Action needed on ${params.invoiceNumber}`
              : `New invoice ${params.invoiceNumber} (${formattedAmt})`,
        body:
          params.status === "PAID"
            ? `Your ${formattedAmt} payment is verified. Download your PDF receipt anytime.`
            : params.status === "REJECTED"
              ? params.rejectionNote || "Please double-check your TrxID and resubmit."
              : `Invoice for ${formattedAmt} is ready in your portal.`,
        linkUrl: portalPath,
      });
    }

    if (meta.prefs.emailEnabled) {
      const badge =
        params.status === "PAID"
          ? { label: "Payment Confirmed · Receipt Ready", tone: "approved" as const }
          : params.status === "REJECTED"
            ? { label: "Proof Needs Attention", tone: "revision" as const }
            : { label: "Invoice Issued", tone: "review" as const };

      const heading =
        params.status === "PAID"
          ? `Payment confirmed for ${params.invoiceNumber}`
          : params.status === "REJECTED"
            ? `Payment proof needs another look`
            : `Invoice ${params.invoiceNumber} is ready`;

      const intro =
        params.status === "PAID"
          ? `Thank you! Your payment of ${formattedAmt} has been verified by ${meta.name}. Your official PDF receipt is ready to download.`
          : params.status === "REJECTED"
            ? `${meta.name} could not match the submitted transfer proof for ${params.invoiceNumber}. Please double-check your TrxID and resubmit.`
            : `${meta.name} has issued invoice ${params.invoiceNumber}. Pay online via Stripe or settle via bKash, Nagad, or Bank Transfer.`;

      const html = renderNodlyEmail({
        workspaceName: meta.name,
        brandColor: meta.brandColor,
        preheader: `${heading} (${formattedAmt}).`,
        statusBadge: badge,
        heading,
        intro,
        quote: params.status === "REJECTED" ? params.rejectionNote : undefined,
        metaRows: [
          { label: "Invoice Number", value: params.invoiceNumber, mono: true },
          { label: "Amount", value: formattedAmt, mono: true },
          { label: "Status", value: params.status },
        ],
        cta: {
          label: params.status === "PAID" ? "Download PDF Receipt" : "Open Invoice in Portal",
          url: appUrl(portalPath),
          style: "accent",
        },
      });

      await getEmailAdapter().sendNotification(
        params.clientEmail,
        `[${meta.name}] ${heading} (${formattedAmt})`,
        html
      );
    }

    if (meta.prefs.smsEnabled && params.clientPhone) {
      const smsBody =
        params.status === "PAID"
          ? `${meta.name}: Payment of ${formattedAmt} confirmed for ${params.invoiceNumber}. Download your PDF receipt in the portal.`
          : params.status === "REJECTED"
            ? `${meta.name}: Payment proof for ${params.invoiceNumber} needs re-verification. Please check your portal.`
            : `${meta.name}: New invoice ${params.invoiceNumber} (${formattedAmt}) issued. Pay or submit TrxID: ${appUrl(portalPath)}`;
      await getSmsAdapter().sendSms(params.clientPhone, smsBody);
    }
  } catch (err) {
    console.warn("[Notification] Invoice status dispatch failed:", err);
  }
}

export async function notifyWelcomeWorkspace(params: {
  workspaceName: string;
  workspaceSlug: string;
  brandColor: string;
  ownerName: string;
  ownerEmail: string;
}): Promise<void> {
  try {
    const html = renderNodlyEmail({
      workspaceName: params.workspaceName,
      brandColor: params.brandColor,
      preheader: `Your white-labeled ${params.workspaceName} portal is live on Nodly.`,
      statusBadge: { label: "Workspace Ready", tone: "approved" },
      heading: `Welcome to Nodly, ${params.ownerName}`,
      intro: `Your multi-tenant client portal for ${params.workspaceName} is live. Add your studio logo, configure Bangladesh bKash/Nagad or Stripe billing, and invite your first client.`,
      metaRows: [
        { label: "Workspace", value: params.workspaceName },
        { label: "Branded Portal URL", value: `/login?workspace=${params.workspaceSlug}`, mono: true },
      ],
      cta: { label: "Open Agency Dashboard", url: appUrl("/dashboard"), style: "accent" },
    });
    await getEmailAdapter().sendNotification(
      params.ownerEmail,
      `Welcome to Nodly — ${params.workspaceName} is live`,
      html
    );
  } catch (err) {
    console.warn("[Notification] Welcome email failed:", err);
  }
}

export async function notifyWorkspaceSuspensionChanged(params: {
  workspaceId: string;
  workspaceName: string;
  isSuspended: boolean;
}): Promise<void> {
  try {
    const owners = await getAgencyRecipients(params.workspaceId, ["OWNER"]);
    if (owners.length === 0) return;

    const html = renderNodlyEmail({
      workspaceName: "Nodly Platform",
      brandColor: "#18181B",
      preheader: params.isSuspended
        ? `${params.workspaceName} has been temporarily suspended.`
        : `${params.workspaceName} has been reactivated.`,
      statusBadge: params.isSuspended
        ? { label: "Workspace Suspended", tone: "urgent" }
        : { label: "Workspace Reactivated", tone: "approved" },
      heading: params.isSuspended
        ? `${params.workspaceName} is temporarily suspended`
        : `${params.workspaceName} is active again`,
      intro: params.isSuspended
        ? "Access to your workspace has been temporarily paused by the platform administrator. All project files and audit trails remain intact."
        : "Your workspace has been reactivated. Your team and clients can sign in normally.",
      cta: { label: "Sign In to Nodly", url: appUrl("/login"), style: "ink" },
    });

    await Promise.all(
      owners.map((o) =>
        getEmailAdapter().sendNotification(
          o.email,
          params.isSuspended
            ? `[Nodly] Workspace Suspended: ${params.workspaceName}`
            : `[Nodly] Workspace Reactivated: ${params.workspaceName}`,
          html
        )
      )
    );
  } catch (err) {
    console.warn("[Notification] Suspension email failed:", err);
  }
}
