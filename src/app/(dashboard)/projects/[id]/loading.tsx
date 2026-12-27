import { ProjectWorkspaceSkeleton } from "@/components/ui/skeleton";

export default function AgencyProjectDetailLoading() {
  return (
    <div aria-busy="true" aria-label="Loading project workspace">
      <ProjectWorkspaceSkeleton />
    </div>
  );
}
