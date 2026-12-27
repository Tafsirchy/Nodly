import { notFound } from "next/navigation";
import { requirePageAuth } from "@/lib/rbac";
import { getProjectDetail } from "@/modules/projects";
import { ProjectWorkspaceView, type WorkspaceTab } from "./project-workspace-view";

export const dynamic = "force-dynamic";

export default async function AgencyProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; deliverable?: string }>;
}) {
  const ctx = await requirePageAuth("agency");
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
      backHref="/projects"
      backLabel="Back to Projects"
    />
  );
}
