import { notFound } from "next/navigation";
import { requirePageAuth } from "@/lib/rbac";
import { getProjectDetail } from "@/modules/projects";
import { ProjectWorkspaceView } from "../project-workspace-view";

export const dynamic = "force-dynamic";

export default async function ProjectMilestonesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePageAuth("agency");
  const { id } = await params;
  let project;
  try {
    project = await getProjectDetail(ctx, id);
  } catch {
    notFound();
  }
  return (
    <ProjectWorkspaceView
      project={project}
      viewerRole={ctx.role}
      initialTab="milestones"
      backHref="/projects"
      backLabel="Back to Projects"
    />
  );
}
