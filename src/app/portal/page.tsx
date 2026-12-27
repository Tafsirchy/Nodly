import { ArrowRight, CheckCircle2, FolderKanban } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ServerPagination } from "@/components/ui/pagination";
import { db } from "@/lib/db";
import { requirePageAuth } from "@/lib/rbac";
import { formatCurrency, formatDate } from "@/lib/utils";
import { listWorkspaceInvoices } from "@/modules/invoices";
import { listProjects } from "@/modules/projects";

export const dynamic = "force-dynamic";

export default async function ClientPortalHomePage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string; page?: string }>;
}) {
  const ctx = await requirePageAuth("client");
  const sp = await searchParams;
  const currentPage = Math.max(1, Number(sp.page || 1) || 1);
  const INVOICES_PAGE_SIZE = 8;

  // Focused parallel queries — avoids running 8+ agency-only dashboard KPI queries on client portal loads
  const [projects, invoices, awaitingReview] = await Promise.all([
    listProjects(ctx),
    listWorkspaceInvoices(ctx),
    ctx.clientId
      ? db.deliverable.findMany({
          where: {
            status: "IN_REVIEW",
            project: {
              workspaceId: ctx.workspace.id,
              clientId: ctx.clientId,
            },
          },
          select: {
            id: true,
            title: true,
            currentVersion: true,
            project: { select: { id: true, title: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  const actionInvoices = invoices.filter(
    (inv) => inv.status === "SENT" || inv.status === "OVERDUE"
  );

  return (
    <div className="space-y-8">
      {sp.payment === "success" && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#047857]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Payment confirmed — your invoice is marked Paid and your PDF receipt is ready.
        </div>
      )}

      {/* Calm Client Header — zero clutter */}
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">
          Welcome, {ctx.user.name.split(" ")[0]}
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Review deliverables, drop visual feedback, download finals, and settle invoices with{" "}
          {ctx.workspace.name}.
        </p>
      </div>

      {/* Action Needed — Single Calm Focus Surface (Hick's Law) */}
      {(awaitingReview.length > 0 || actionInvoices.length > 0) && (
        <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#FAFAFA] px-5 py-3">
            <h2 className="text-xs font-semibold text-[#09090B]">Action Needed</h2>
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              {awaitingReview.length + actionInvoices.length} item
              {awaitingReview.length + actionInvoices.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="divide-y divide-[#F4F4F5]">
            {awaitingReview.map((d) => (
              <Link
                key={d.id}
                href={`/portal/projects/${d.project.id}?tab=deliverables&deliverable=${d.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge status="IN_REVIEW" />
                    <span className="truncate text-sm font-medium text-[#09090B]">
                      {d.title} · V{d.currentVersion}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#71717A]">{d.project.title}</p>
                </div>
                <span
                  className="inline-flex items-center gap-1 text-xs font-medium"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Review &amp; Nod
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}

            {actionInvoices.map((inv) => (
              <Link
                key={inv.id}
                href={`/portal/projects/${inv.project.id}?tab=invoices`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    <span className="font-mono text-xs font-semibold text-[#09090B]">
                      {inv.invoiceNumber}
                    </span>
                    <span className="text-sm font-medium text-[#09090B] tabular-nums">
                      {formatCurrency(inv.amount, inv.currency)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    {inv.project.title} · Due {formatDate(inv.dueDate)}
                  </p>
                </div>
                <span
                  className="inline-flex items-center gap-1 text-xs font-medium"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Pay Now
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Your Projects */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[#09090B]">Your Projects ({projects.length})</h2>
        {projects.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="No assigned projects yet"
            description="When your agency assigns a project to your account, it will appear here immediately."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((p) => {
              const pct =
                p.milestonesTotal > 0
                  ? Math.round((p.milestonesCompleted / p.milestonesTotal) * 100)
                  : 0;
              return (
                <Link
                  key={p.id}
                  href={`/portal/projects/${p.id}`}
                  className="group block rounded-xl border border-[#E4E4E7] bg-white p-5 transition hover:border-[#D4D4D8]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={p.mode} />
                    <StatusBadge status={p.status} />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[#09090B] group-hover:underline">
                    {p.title}
                  </h3>
                  {p.description && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#52525B]">
                      {p.description}
                    </p>
                  )}

                  <div className="mt-4 flex items-center gap-3">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: "var(--brand-accent)" }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                      {p.usedRevisions}/{p.maxRevisions} rev
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs">
                    <span className="text-[#71717A]">Due {formatDate(p.dueDate)}</span>
                    <span
                      className="inline-flex items-center gap-1 font-medium"
                      style={{ color: "var(--brand-accent)" }}
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Billing & Receipts */}
      {invoices.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#09090B]">
              Billing &amp; Receipts ({invoices.length})
            </h2>
          </div>
          <div className="divide-y divide-[#F4F4F5]">
            {invoices
              .slice((currentPage - 1) * INVOICES_PAGE_SIZE, currentPage * INVOICES_PAGE_SIZE)
              .map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono font-semibold text-[#09090B]">
                    {inv.invoiceNumber}
                  </span>
                  <StatusBadge status={inv.status} />
                  <StatusBadge status={inv.paymentMethod} />
                  <span className="text-[#52525B]">{inv.project.title}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-medium text-[#09090B] tabular-nums">
                    {formatCurrency(inv.amount, inv.currency)}
                  </span>
                  <Link
                    href={`/portal/projects/${inv.project.id}?tab=invoices`}
                    className="font-medium transition hover:underline"
                    style={{ color: "var(--brand-accent)" }}
                  >
                    View →
                  </Link>
                </div>
              </div>
            ))}
          </div>
          {invoices.length > INVOICES_PAGE_SIZE && (
            <div className="px-5 pb-4">
              <ServerPagination
                page={currentPage}
                totalItems={invoices.length}
                pageSize={INVOICES_PAGE_SIZE}
                basePath="/portal"
                itemLabel="invoices"
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
