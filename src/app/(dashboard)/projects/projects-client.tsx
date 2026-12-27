"use client";

import * as React from "react";
import { ArrowRight, FolderKanban, Plus, Search } from "lucide-react";
import Link from "next/link";
import { type ClientOption, NewProjectModal } from "@/components/features/project-forms";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination, usePagination } from "@/components/ui/pagination";
import { formatDate } from "@/lib/utils";

interface ProjectCardItem {
  id: string;
  title: string;
  description: string | null;
  mode: string;
  status: string;
  maxRevisions: number;
  usedRevisions: number;
  dueDate: string | Date | null;
  client: { id: string; name: string; companyName: string | null; email: string };
  milestonesCompleted: number;
  milestonesTotal: number;
  inReviewDeliverables: number;
  approvedDeliverables: number;
  _count: { milestones: number; deliverables: number; invoices: number };
}

export function ProjectsClient({
  projects,
  clients,
}: {
  projects: ProjectCardItem[];
  clients: ClientOption[];
}) {
  const [openCreate, setOpenCreate] = React.useState(false);
  const [modeFilter, setModeFilter] = React.useState<string>("ALL");
  const [searchQuery, setSearchQuery] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (modeFilter !== "ALL" && p.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.client.name.toLowerCase().includes(q) ||
        (p.client.companyName && p.client.companyName.toLowerCase().includes(q))
      );
    });
  }, [projects, modeFilter, searchQuery]);

  const pager = usePagination(filtered, 9, `${modeFilter}:${searchQuery}`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">Projects</h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Web, Design, and Retainer client workspaces.
          </p>
        </div>

        <Button variant="ink" onClick={() => setOpenCreate(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          New Project
        </Button>
      </div>

      {/* Mode Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "DESIGN", "WEB", "RETAINER"].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setModeFilter(mode)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                modeFilter === mode
                  ? "border-[#18181B] bg-[#18181B] text-white"
                  : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
              }`}
            >
              {mode === "ALL" ? `All (${projects.length})` : mode}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#A1A1AA]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects or clients..."
            className="h-8.5 pl-8 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No matching projects"
          description="Create a new project or adjust your project mode filter."
          action={
            <Button variant="ink" onClick={() => setOpenCreate(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              New Project
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pager.pageItems.map((project) => {
            const pct =
              project.milestonesTotal > 0
                ? Math.round((project.milestonesCompleted / project.milestonesTotal) * 100)
                : 0;
            return (
              <Card key={project.id} className="flex flex-col transition hover:border-[#D4D4D8]">
                <CardContent className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={project.mode} />
                      <StatusBadge status={project.status} />
                    </div>
                    <Link
                      href={`/projects/${project.id}`}
                      className="mt-3 block text-base font-semibold text-[#09090B] hover:underline"
                    >
                      {project.title}
                    </Link>
                    <p className="mt-0.5 text-xs font-medium text-[#52525B]">
                      {project.client.companyName || project.client.name}
                    </p>
                    {project.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#52525B]">
                        {project.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 space-y-3 border-t border-[#F4F4F5] pt-4">
                    <div className="flex items-center justify-between text-[11px] text-[#52525B]">
                      <span>
                        Milestones {project.milestonesCompleted}/{project.milestonesTotal}
                      </span>
                      <span>
                        Revisions {project.usedRevisions}/{project.maxRevisions}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#E4E4E7]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: "var(--brand-accent)",
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-[#A1A1AA]">Due {formatDate(project.dueDate)}</span>
                      <Link
                        href={`/projects/${project.id}`}
                        className="inline-flex items-center gap-1 font-medium hover:underline"
                        style={{ color: "var(--brand-accent)" }}
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          </div>

          <Pagination
            page={pager.page}
            totalItems={pager.totalItems}
            pageSize={pager.pageSize}
            onPageChange={pager.setPage}
            itemLabel="projects"
          />
        </div>
      )}

      <NewProjectModal open={openCreate} onOpenChange={setOpenCreate} clients={clients} />
    </div>
  );
}
