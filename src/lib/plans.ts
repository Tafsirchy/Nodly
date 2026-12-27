import type { PlanType } from "@prisma/client";
import { db } from "@/lib/db";

export interface PlanLimitSpec {
  label: string;
  maxMembers: number | null; // null = unlimited
  maxActiveProjects: number | null;
  maxClients: number | null;
  customDomainAllowed: boolean;
}

export const PLAN_LIMITS: Record<PlanType, PlanLimitSpec> = {
  SOLO: {
    label: "Solo Freelancer",
    maxMembers: 1,
    maxActiveProjects: 3,
    maxClients: 5,
    customDomainAllowed: false,
  },
  TEAM: {
    label: "Studio Team",
    maxMembers: 5,
    maxActiveProjects: 15,
    maxClients: 25,
    customDomainAllowed: false,
  },
  AGENCY: {
    label: "Agency Unlimited",
    maxMembers: null,
    maxActiveProjects: null,
    maxClients: null,
    customDomainAllowed: true,
  },
};

export type QuotaResource = "projects" | "clients" | "members";

export async function assertWorkspaceQuota(
  workspaceId: string,
  resource: QuotaResource
): Promise<void> {
  const workspace = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { plan: true },
  });
  if (!workspace) {
    throw new Error("NOT_FOUND: Workspace not found");
  }

  const spec = PLAN_LIMITS[workspace.plan];

  if (resource === "projects" && spec.maxActiveProjects !== null) {
    const count = await db.project.count({
      where: { workspaceId, status: { in: ["ACTIVE", "ON_HOLD"] } },
    });
    if (count >= spec.maxActiveProjects) {
      throw new Error(
        `CONFLICT: Plan limit reached (${count}/${spec.maxActiveProjects} active projects on ${workspace.plan} plan). Upgrade plan to add more projects.`
      );
    }
  }

  if (resource === "clients" && spec.maxClients !== null) {
    const count = await db.client.count({ where: { workspaceId } });
    if (count >= spec.maxClients) {
      throw new Error(
        `CONFLICT: Plan limit reached (${count}/${spec.maxClients} clients on ${workspace.plan} plan). Upgrade plan to add more clients.`
      );
    }
  }

  if (resource === "members" && spec.maxMembers !== null) {
    const count = await db.workspaceMember.count({
      where: { workspaceId, role: { in: ["OWNER", "ADMIN", "MEMBER"] } },
    });
    if (count >= spec.maxMembers) {
      throw new Error(
        `CONFLICT: Plan limit reached (${count}/${spec.maxMembers} agency team members on ${workspace.plan} plan). Upgrade plan to invite more teammates.`
      );
    }
  }
}
