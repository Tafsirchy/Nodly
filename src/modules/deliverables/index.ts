import type {
  ApprovalDecision,
  DeliverableStatus,
  DeliverableType,
} from "@prisma/client";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { db } from "@/lib/db";
import {
  type AuthContext,
  AuthError,
  assertTenantAccess,
  isAgencyRole,
} from "@/lib/rbac";
import { toEmbedIframeSrc, validateEmbedUrl } from "@/lib/security";
import { logActivity } from "@/modules/audit";
import {
  notifyApprovalDecision,
  notifyDeliverableReadyForReview,
  notifyVisualAnnotationAdded,
} from "@/modules/notifications";

export interface CreateOrAddVersionInput {
  deliverableId?: string;
  title?: string;
  description?: string | null;
  type?: DeliverableType;
  status?: DeliverableStatus;
  fileKey: string;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  changelog?: string | null;
}

export interface CreateAnnotationInput {
  versionId?: string;
  xPercent: number;
  yPercent: number;
  content: string;
}

export interface SubmitApprovalInput {
  decision: ApprovalDecision;
  reason?: string | null;
  versionId?: string;
}

function validateFileKeyForType(
  workspaceId: string,
  type: DeliverableType,
  rawFileKey: string
): string {
  if (type === "EMBED_LINK") {
    const check = validateEmbedUrl(rawFileKey);
    if (!check.valid || !check.normalizedUrl) {
      throw new Error(`BAD_REQUEST: ${check.error ?? "Invalid embed URL"}`);
    }
    return check.normalizedUrl;
  }

  const trimmed = rawFileKey.trim();
  if (!trimmed) {
    throw new Error("BAD_REQUEST: fileKey is required");
  }
  if (
    !trimmed.startsWith(`${workspaceId}/`) &&
    !trimmed.startsWith("/demo-assets/")
  ) {
    throw new Error("BAD_REQUEST: File key does not belong to this workspace");
  }
  return trimmed;
}

export async function createOrAddVersion(
  ctx: AuthContext,
  projectId: string,
  input: CreateOrAddVersionInput
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      title: true,
      workspaceId: true,
      clientId: true,
      client: { select: { email: true, userId: true, phone: true } },
    },
  });

  if (!project) {
    throw new Error("NOT_FOUND: Project not found");
  }

  assertTenantAccess(ctx, project.workspaceId, project.clientId);

  const storage = getStorageAdapter();

  // Case 1: Append a new version to an existing unlocked deliverable
  if (input.deliverableId) {
    const existing = await db.deliverable.findUnique({
      where: { id: input.deliverableId },
      select: {
        id: true,
        projectId: true,
        title: true,
        type: true,
        currentVersion: true,
        isLocked: true,
        status: true,
      },
    });

    if (!existing || existing.projectId !== project.id) {
      throw new Error("NOT_FOUND: Deliverable not found in this project");
    }

    if (existing.isLocked || existing.status === "APPROVED") {
      throw new Error(
        "CONFLICT: Deliverable is already approved and locked; new versions cannot be uploaded"
      );
    }

    const validatedFileKey = validateFileKeyForType(
      ctx.workspace.id,
      existing.type,
      input.fileKey
    );

    const nextVersionNumber = existing.currentVersion + 1;

    const { deliverable, version } = await db.$transaction(async (tx) => {
      const updatedDeliverable = await tx.deliverable.update({
        where: { id: existing.id },
        data: {
          currentVersion: nextVersionNumber,
          status: input.status ?? "IN_REVIEW",
        },
      });

      const createdVersion = await tx.deliverableVersion.create({
        data: {
          deliverableId: existing.id,
          versionNumber: nextVersionNumber,
          fileKey: validatedFileKey,
          fileName: input.fileName?.trim() || null,
          fileSize: input.fileSize ?? null,
          mimeType: input.mimeType?.trim() || null,
          changelog: input.changelog?.trim() || null,
          uploadedById: ctx.user.id,
        },
        include: {
          uploadedBy: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
          annotations: true,
        },
      });

      return { deliverable: updatedDeliverable, version: createdVersion };
    });

    await logActivity({
      workspaceId: ctx.workspace.id,
      projectId: project.id,
      actorId: ctx.user.id,
      action: "DELIVERABLE_VERSION_UPLOADED",
      entityType: "DeliverableVersion",
      entityId: version.id,
      metadata: {
        deliverableId: deliverable.id,
        title: deliverable.title,
        version: version.versionNumber,
      },
    });

    if (deliverable.status === "IN_REVIEW" && project.client?.email) {
      void notifyDeliverableReadyForReview({
        workspaceId: ctx.workspace.id,
        workspaceName: ctx.workspace.name,
        projectId: project.id,
        projectTitle: project.title,
        clientEmail: project.client.email,
        clientUserId: project.client.userId,
        clientPhone: project.client.phone,
        deliverableTitle: deliverable.title,
        deliverableId: deliverable.id,
        versionNumber: version.versionNumber,
      });
    }

    const signedUrl =
      deliverable.type === "FILE"
        ? await storage.getDownloadSignedUrl(version.fileKey)
        : version.fileKey;

    return {
      deliverable,
      version: {
        ...version,
        signedUrl,
        downloadUrl: signedUrl,
        embedSrc:
          deliverable.type === "EMBED_LINK" ? toEmbedIframeSrc(version.fileKey) : null,
      },
    };
  }

  // Case 2: Create a brand-new Deliverable with v1
  const cleanTitle = input.title?.trim();
  if (!cleanTitle) {
    throw new Error("BAD_REQUEST: Deliverable title is required");
  }

  const deliverableType: DeliverableType = input.type ?? "FILE";
  const validatedFileKey = validateFileKeyForType(
    ctx.workspace.id,
    deliverableType,
    input.fileKey
  );

  const { deliverable, version } = await db.$transaction(async (tx) => {
    const createdDeliverable = await tx.deliverable.create({
      data: {
        projectId: project.id,
        title: cleanTitle,
        description: input.description?.trim() || null,
        type: deliverableType,
        currentVersion: 1,
        status: input.status ?? "IN_REVIEW",
        isLocked: false,
      },
    });

    const createdVersion = await tx.deliverableVersion.create({
      data: {
        deliverableId: createdDeliverable.id,
        versionNumber: 1,
        fileKey: validatedFileKey,
        fileName: input.fileName?.trim() || null,
        fileSize: input.fileSize ?? null,
        mimeType: input.mimeType?.trim() || null,
        changelog: input.changelog?.trim() || "Initial version",
        uploadedById: ctx.user.id,
      },
      include: {
        uploadedBy: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        annotations: true,
      },
    });

    return { deliverable: createdDeliverable, version: createdVersion };
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: project.id,
    actorId: ctx.user.id,
    action: "DELIVERABLE_CREATED",
    entityType: "Deliverable",
    entityId: deliverable.id,
    metadata: {
      title: deliverable.title,
      type: deliverable.type,
      version: 1,
    },
  });

  if (deliverable.status === "IN_REVIEW" && project.client?.email) {
    void notifyDeliverableReadyForReview({
      workspaceId: ctx.workspace.id,
      workspaceName: ctx.workspace.name,
      projectId: project.id,
      projectTitle: project.title,
      clientEmail: project.client.email,
      clientUserId: project.client.userId,
      clientPhone: project.client.phone,
      deliverableTitle: deliverable.title,
      deliverableId: deliverable.id,
      versionNumber: 1,
    });
  }

  const signedUrl =
    deliverable.type === "FILE"
      ? await storage.getDownloadSignedUrl(version.fileKey)
      : version.fileKey;

  return {
    deliverable,
    version: {
      ...version,
      signedUrl,
      downloadUrl: signedUrl,
      embedSrc:
        deliverable.type === "EMBED_LINK" ? toEmbedIframeSrc(version.fileKey) : null,
    },
  };
}

export async function updateDeliverableStatus(
  ctx: AuthContext,
  deliverableId: string,
  status: DeliverableStatus,
  extra?: { title?: string; description?: string | null }
) {
  if (!isAgencyRole(ctx.role)) {
    throw new AuthError("Forbidden: agency access required", 403, "FORBIDDEN");
  }

  const existing = await db.deliverable.findUnique({
    where: { id: deliverableId },
    include: {
      project: {
        select: {
          id: true,
          title: true,
          workspaceId: true,
          clientId: true,
          client: { select: { email: true, userId: true, phone: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new Error("NOT_FOUND: Deliverable not found");
  }

  assertTenantAccess(ctx, existing.project.workspaceId, existing.project.clientId);

  if (existing.isLocked && status !== "APPROVED") {
    throw new Error(
      "CONFLICT: Approved deliverable is locked and cannot be reverted"
    );
  }

  const updated = await db.deliverable.update({
    where: { id: deliverableId },
    data: {
      status,
      isLocked: status === "APPROVED" ? true : existing.isLocked,
      title: extra?.title !== undefined ? extra.title.trim() : undefined,
      description:
        extra?.description !== undefined ? extra.description?.trim() || null : undefined,
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: existing.project.id,
    actorId: ctx.user.id,
    action: "DELIVERABLE_STATUS_UPDATED",
    entityType: "Deliverable",
    entityId: updated.id,
    metadata: {
      title: updated.title,
      previousStatus: existing.status,
      status: updated.status,
      isLocked: updated.isLocked,
    },
  });

  if (updated.status === "IN_REVIEW" && existing.status !== "IN_REVIEW" && existing.project.client?.email) {
    void notifyDeliverableReadyForReview({
      workspaceId: ctx.workspace.id,
      workspaceName: ctx.workspace.name,
      projectId: existing.project.id,
      projectTitle: existing.project.title,
      clientEmail: existing.project.client.email,
      clientUserId: existing.project.client.userId,
      clientPhone: existing.project.client.phone,
      deliverableTitle: updated.title,
      deliverableId: updated.id,
      versionNumber: updated.currentVersion,
    });
  }

  return updated;
}

export async function createAnnotation(
  ctx: AuthContext,
  deliverableId: string,
  input: CreateAnnotationInput
) {
  if (
    !Number.isFinite(input.xPercent) ||
    !Number.isFinite(input.yPercent) ||
    input.xPercent < 0 ||
    input.xPercent > 100 ||
    input.yPercent < 0 ||
    input.yPercent > 100
  ) {
    throw new Error("BAD_REQUEST: Annotation coordinates must be between 0 and 100");
  }

  const deliverable = await db.deliverable.findUnique({
    where: { id: deliverableId },
    include: {
      project: {
        select: {
          id: true,
          title: true,
          workspaceId: true,
          clientId: true,
          client: { select: { email: true, userId: true } },
        },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        select: { id: true, versionNumber: true },
      },
    },
  });

  if (!deliverable) {
    throw new Error("NOT_FOUND: Deliverable not found");
  }

  assertTenantAccess(ctx, deliverable.project.workspaceId, deliverable.project.clientId);

  const targetVersion = input.versionId
    ? deliverable.versions.find((v) => v.id === input.versionId)
    : deliverable.versions[0];

  if (!targetVersion) {
    throw new Error("BAD_REQUEST: Deliverable version not found");
  }

  const annotation = await db.annotation.create({
    data: {
      versionId: targetVersion.id,
      authorId: ctx.user.id,
      xPercent: Math.round(input.xPercent * 100) / 100,
      yPercent: Math.round(input.yPercent * 100) / 100,
      content: input.content.trim(),
      isResolved: false,
    },
    include: {
      author: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: deliverable.project.id,
    actorId: ctx.user.id,
    action: "ANNOTATION_CREATED",
    entityType: "Annotation",
    entityId: annotation.id,
    metadata: {
      deliverableId: deliverable.id,
      deliverableTitle: deliverable.title,
      versionNumber: targetVersion.versionNumber,
      xPercent: annotation.xPercent,
      yPercent: annotation.yPercent,
    },
  });

  void notifyVisualAnnotationAdded({
    workspaceId: ctx.workspace.id,
    projectId: deliverable.project.id,
    projectTitle: deliverable.project.title,
    deliverableId: deliverable.id,
    deliverableTitle: deliverable.title,
    versionNumber: targetVersion.versionNumber,
    authorId: ctx.user.id,
    authorName: ctx.user.name,
    authorIsClient: ctx.role === "CLIENT",
    clientUserId: deliverable.project.client?.userId,
    clientEmail: deliverable.project.client?.email,
    content: annotation.content,
    xPercent: annotation.xPercent,
    yPercent: annotation.yPercent,
  });

  return annotation;
}

export async function toggleAnnotationResolved(
  ctx: AuthContext,
  annotationId: string,
  isResolved: boolean
) {
  const existing = await db.annotation.findUnique({
    where: { id: annotationId },
    include: {
      version: {
        include: {
          deliverable: {
            include: {
              project: { select: { id: true, workspaceId: true, clientId: true } },
            },
          },
        },
      },
    },
  });

  if (!existing) {
    throw new Error("NOT_FOUND: Annotation not found");
  }

  assertTenantAccess(
    ctx,
    existing.version.deliverable.project.workspaceId,
    existing.version.deliverable.project.clientId
  );

  const updated = await db.annotation.update({
    where: { id: annotationId },
    data: { isResolved },
    include: {
      author: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: existing.version.deliverable.project.id,
    actorId: ctx.user.id,
    action: isResolved ? "ANNOTATION_RESOLVED" : "ANNOTATION_REOPENED",
    entityType: "Annotation",
    entityId: updated.id,
    metadata: {
      deliverableId: existing.version.deliverable.id,
      versionNumber: existing.version.versionNumber,
      isResolved,
    },
  });

  return updated;
}

/**
 * Strict Deliverable Approval & Revision Cap State Machine:
 * - Already locked/approved -> 409 CONFLICT
 * - APPROVED -> locks deliverable (isLocked: true, status: APPROVED), creates Approval + Audit log
 * - CHANGES_REQUESTED -> checks usedRevisions < maxRevisions (409 CONFLICT if capped),
 *   atomically increments usedRevisions, sets status REVISION_REQUESTED, creates Approval + Audit log
 */
export async function submitApproval(
  ctx: AuthContext,
  deliverableId: string,
  input: SubmitApprovalInput,
  ipAddress?: string | null
) {
  if (ctx.role === "MEMBER") {
    throw new AuthError(
      "Forbidden: only clients or workspace admins can submit deliverable approvals",
      403,
      "FORBIDDEN"
    );
  }

  const deliverable = await db.deliverable.findUnique({
    where: { id: deliverableId },
    include: {
      project: {
        select: {
          id: true,
          workspaceId: true,
          clientId: true,
          maxRevisions: true,
          usedRevisions: true,
        },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        select: { id: true, versionNumber: true },
      },
    },
  });

  if (!deliverable) {
    throw new Error("NOT_FOUND: Deliverable not found");
  }

  assertTenantAccess(ctx, deliverable.project.workspaceId, deliverable.project.clientId);

  if (deliverable.isLocked || deliverable.status === "APPROVED") {
    throw new Error("CONFLICT: Deliverable has already been approved and locked");
  }

  const targetVersion = input.versionId
    ? deliverable.versions.find((v) => v.id === input.versionId)
    : deliverable.versions[0];

  if (!targetVersion) {
    throw new Error("BAD_REQUEST: Deliverable has no version available to review");
  }

  const cleanReason = input.reason?.trim() || null;

  const outcome = await db.$transaction(async (tx) => {
    // Re-read current state inside transaction for strict concurrency safety
    const freshDeliverable = await tx.deliverable.findUniqueOrThrow({
      where: { id: deliverable.id },
      select: { id: true, isLocked: true, status: true, title: true },
    });

    if (freshDeliverable.isLocked || freshDeliverable.status === "APPROVED") {
      throw new Error("CONFLICT: Deliverable has already been approved and locked");
    }

    if (input.decision === "APPROVED") {
      const approval = await tx.approval.create({
        data: {
          deliverableId: deliverable.id,
          versionId: targetVersion.id,
          reviewerId: ctx.user.id,
          decision: "APPROVED",
          reason: cleanReason,
          ipAddress: ipAddress ?? null,
        },
        include: {
          reviewer: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
          version: {
            select: { id: true, versionNumber: true },
          },
        },
      });

      const updatedDeliverable = await tx.deliverable.update({
        where: { id: deliverable.id },
        data: {
          status: "APPROVED",
          isLocked: true,
        },
      });

      const currentProject = await tx.project.findUniqueOrThrow({
        where: { id: deliverable.project.id },
        select: { id: true, usedRevisions: true, maxRevisions: true },
      });

      return {
        approval,
        deliverable: updatedDeliverable,
        project: currentProject,
      };
    }

    // CHANGES_REQUESTED path: enforce revision cap atomically
    const freshProject = await tx.project.findUniqueOrThrow({
      where: { id: deliverable.project.id },
      select: { id: true, usedRevisions: true, maxRevisions: true },
    });

    if (freshProject.usedRevisions >= freshProject.maxRevisions) {
      throw new Error(
        `CONFLICT: Revision limit reached (${freshProject.usedRevisions}/${freshProject.maxRevisions}). Additional revision rounds require agency approval.`
      );
    }

    const updatedProject = await tx.project.update({
      where: { id: freshProject.id },
      data: { usedRevisions: { increment: 1 } },
      select: { id: true, usedRevisions: true, maxRevisions: true },
    });

    const approval = await tx.approval.create({
      data: {
        deliverableId: deliverable.id,
        versionId: targetVersion.id,
        reviewerId: ctx.user.id,
        decision: "CHANGES_REQUESTED",
        reason: cleanReason,
        ipAddress: ipAddress ?? null,
      },
      include: {
        reviewer: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        version: {
          select: { id: true, versionNumber: true },
        },
      },
    });

    const updatedDeliverable = await tx.deliverable.update({
      where: { id: deliverable.id },
      data: {
        status: "REVISION_REQUESTED",
      },
    });

    return {
      approval,
      deliverable: updatedDeliverable,
      project: updatedProject,
    };
  });

  await logActivity({
    workspaceId: ctx.workspace.id,
    projectId: deliverable.project.id,
    actorId: ctx.user.id,
    action:
      input.decision === "APPROVED" ? "DELIVERABLE_APPROVED" : "REVISION_REQUESTED",
    entityType: "Deliverable",
    entityId: deliverable.id,
    metadata:
      input.decision === "APPROVED"
        ? {
            title: deliverable.title,
            version: targetVersion.versionNumber,
            locked: true,
            reason: cleanReason,
            ipAddress: ipAddress ?? null,
          }
        : {
            title: deliverable.title,
            version: targetVersion.versionNumber,
            usedRevisions: outcome.project.usedRevisions,
            maxRevisions: outcome.project.maxRevisions,
            reason: cleanReason,
            ipAddress: ipAddress ?? null,
          },
  });

  void notifyApprovalDecision({
    workspaceId: ctx.workspace.id,
    workspaceName: ctx.workspace.name,
    projectId: deliverable.project.id,
    projectTitle: deliverable.title,
    deliverableTitle: deliverable.title,
    versionNumber: targetVersion.versionNumber,
    reviewerName: ctx.user.name,
    decision: input.decision,
    reason: cleanReason,
  });

  return outcome;
}
