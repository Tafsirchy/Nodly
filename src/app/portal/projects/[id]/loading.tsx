import { ProjectWorkspaceSkeleton } from "@/components/ui/skeleton";

export default function PortalProjectLoading() {
  return (
    <div aria-busy="true" aria-label="Loading project preview">
      <ProjectWorkspaceSkeleton />
    </div>
  );
}
