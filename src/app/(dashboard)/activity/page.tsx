import { Activity, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ServerPagination } from "@/components/ui/pagination";
import { requirePageAuth } from "@/lib/rbac";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import { listActivityEvents } from "@/modules/audit";

export const dynamic = "force-dynamic";

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ entityType?: string; page?: string }>;
}) {
  const ctx = await requirePageAuth("agency");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || 1) || 1);
  const entityType = sp.entityType || undefined;

  const data = await listActivityEvents(ctx, {
    entityType,
    page,
    pageSize: 25,
  });

  const entityFilters = [
    { label: "All Events", value: "" },
    { label: "Deliverables", value: "Deliverable" },
    { label: "Invoices", value: "Invoice" },
    { label: "Projects", value: "Project" },
    { label: "Clients", value: "Client" },
    { label: "Workspace", value: "Workspace" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">
            Activity Log
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Immutable append-only record of uploads, approvals, payments, and workspace updates.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-medium text-[#047857]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Append-Only Audit Trail
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {entityFilters.map((f) => {
          const active = (entityType ?? "") === f.value;
          const href = f.value ? `/activity?entityType=${f.value}` : "/activity";
          return (
            <Link
              key={f.label}
              href={href}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-[#18181B] bg-[#18181B] text-white"
                  : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Workspace Events ({data.total})
          </CardTitle>
          <CardDescription>
            Showing page {data.page} of {Math.max(1, data.totalPages)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#52525B]">
              No audit events recorded for this filter.
            </p>
          ) : (
            <div className="divide-y divide-[#F4F4F5]">
              {data.items.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-start justify-between gap-4 py-3.5"
                >
                  <div className="flex items-start gap-3">
                    <Avatar name={ev.actor.name} size="sm" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#09090B]">
                          {ev.actor.name}
                        </span>
                        <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] font-medium text-[#09090B]">
                          {ev.action}
                        </span>
                        <span className="font-mono text-[11px] text-[#A1A1AA]">
                          {ev.entityType}
                        </span>
                      </div>
                      {ev.project && (
                        <p className="mt-1 text-xs text-[#52525B]">
                          Project:{" "}
                          <Link
                            href={`/projects/${ev.project.id}`}
                            className="font-medium text-[#09090B] hover:underline"
                          >
                            {ev.project.title}
                          </Link>
                        </p>
                      )}
                      {ev.metadata && (
                        <pre className="mt-1.5 max-w-xl overflow-x-auto rounded-md bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-[11px] text-[#52525B]">
                          {JSON.stringify(ev.metadata)}
                        </pre>
                      )}
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#A1A1AA]">
                    <p>{formatRelativeTime(ev.createdAt)}</p>
                    <p className="mt-0.5 font-mono text-[10px]">{formatDate(ev.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <ServerPagination
            page={data.page}
            totalItems={data.total}
            pageSize={data.pageSize}
            basePath="/activity"
            extraParams={{ entityType }}
            itemLabel="events"
            className="mt-4"
          />
        </CardContent>
      </Card>
    </div>
  );
}
