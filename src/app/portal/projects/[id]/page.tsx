import { notFound } from "next/navigation";
import {
  ProjectWorkspaceView,
  type WorkspaceTab,
} from "@/app/(dashboard)/projects/[id]/project-workspace-view";
import { requirePageAuth } from "@/lib/rbac";
import { getProjectDetail } from "@/modules/projects";

export const dynamic = "force-dynamic";

export default async function ClientPortalProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; deliverable?: string }>;
}) {
  const ctx = await requirePageAuth("client");
  const { id } = await params;
  const sp = await searchParams;

  let project;
  try {
    project = await getProjectDetail(ctx, id);
  } catch {
    notFound();
  }

  const validTabs: WorkspaceTab[] = ["deliverables", "milestones", "invoices", "discussion"];
  const initialTab = validTabs.includes(sp.tab as WorkspaceTab)
    ? (sp.tab as WorkspaceTab)
    : "deliverables";

  return (
    <ProjectWorkspaceView
      project={project}
      viewerRole={ctx.role}
      initialTab={initialTab}
      initialDeliverableId={sp.deliverable}
      backHref="/portal"
      backLabel="Back to My Projects"
    />
  );
}
