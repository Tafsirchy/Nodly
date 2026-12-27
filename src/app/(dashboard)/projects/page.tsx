import { requirePageAuth } from "@/lib/rbac";
import { listClients } from "@/modules/clients";
import { listProjects } from "@/modules/projects";
import { ProjectsClient } from "./projects-client";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const ctx = await requirePageAuth("agency");
  const [projects, clients] = await Promise.all([listProjects(ctx), listClients(ctx)]);

  return (
    <ProjectsClient
      projects={projects}
      clients={clients.map((c) => ({
        id: c.id,
        name: c.name,
        companyName: c.companyName,
      }))}
    />
  );
}
