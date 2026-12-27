import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  Users,
} from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { requirePageAuth } from "@/lib/rbac";
import { formatCurrency, formatDate, formatRelativeTime } from "@/lib/utils";
import { getDashboardSummary } from "@/modules/workspace";
import { QuickVerifyInvoiceButton } from "./dashboard-actions";
import { ExitInspectBanner } from "./exit-inspect-button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await requirePageAuth("agency");
  const summary = await getDashboardSummary(ctx);
  const canSeeFinancials = ctx.role === "OWNER" || ctx.role === "ADMIN";

  const paidBdt = summary.kpis.paidRevenueByCurrency.BDT ?? 0;
  const paidUsd = summary.kpis.paidRevenueByCurrency.USD ?? 0;
  const pendingBdt = summary.kpis.pendingRevenueByCurrency.BDT ?? 0;
  const pendingUsd = summary.kpis.pendingRevenueByCurrency.USD ?? 0;

  return (
    <div className="space-y-8">
      {ctx.isInspectingTenant && <ExitInspectBanner workspaceName={ctx.workspace.name} />}

      {/* Calm Header — zero kicker spam */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">
            Good day, {ctx.user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            {canSeeFinancials
              ? `${ctx.workspace.name} · Approvals, active deliveries, and billing at a glance.`
              : `${ctx.workspace.name} · Your assigned tasks and open client feedback pins.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/clients"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            <Users className="h-3.5 w-3.5 text-[#71717A]" />
            Clients
          </Link>
          <Link
            href="/projects"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 text-xs font-medium text-white transition hover:bg-[#27272A]"
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Projects
          </Link>
        </div>
      </div>

      {/* Single Segmented Metric Strip (Stripe/Linear discipline — replaces 4 repetitive boxes) */}
      <section className="grid divide-y divide-[#E4E4E7] overflow-hidden rounded-xl border border-[#E4E4E7] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <p className="text-xs font-medium text-[#71717A]">Active Projects</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#09090B] tabular-nums">
            {summary.kpis.activeProjectsCount}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">
            {summary.kpis.totalClientsCount} active client
            {summary.kpis.totalClientsCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-[#E4E4E7] lg:border-l-0">
          <p className="text-xs font-medium text-[#71717A]">Awaiting Client Nod</p>
          <p
            className="mt-2 text-2xl font-semibold tracking-tight tabular-nums"
            style={{ color: "var(--brand-accent)" }}
          >
            {summary.kpis.deliverablesAwaitingReviewCount}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Deliverables in review</p>
        </div>

        {canSeeFinancials ? (
          <>
            <div className="p-5 sm:border-t sm:border-[#E4E4E7] lg:border-t-0">
              <p className="text-xs font-medium text-[#71717A]">BD Proofs to Verify</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#09090B] tabular-nums">
                {summary.kpis.invoicesPendingVerificationCount}
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                {summary.kpis.unpaidInvoicesCount} open invoice
                {summary.kpis.unpaidInvoicesCount === 1 ? "" : "s"}
              </p>
            </div>

            <div className="p-5 sm:border-l sm:border-t sm:border-[#E4E4E7] lg:border-l-0 lg:border-t-0">
              <p className="text-xs font-medium text-[#71717A]">Collected Revenue</p>
              <p className="mt-2 text-xl font-semibold tracking-tight text-[#09090B] tabular-nums">
                {paidBdt > 0 ? formatCurrency(paidBdt, "BDT") : formatCurrency(paidUsd, "USD")}
                {paidBdt > 0 && paidUsd > 0 && (
                  <span className="ml-1.5 text-sm font-medium text-[#71717A]">
                    + {formatCurrency(paidUsd, "USD")}
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-[#71717A] tabular-nums">
                Pending:{" "}
                {pendingBdt > 0 && formatCurrency(pendingBdt, "BDT")}
                {pendingBdt > 0 && pendingUsd > 0 && " · "}
                {pendingUsd > 0 && formatCurrency(pendingUsd, "USD")}
                {pendingBdt === 0 && pendingUsd === 0 && "All settled"}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="p-5 sm:border-t sm:border-[#E4E4E7] lg:border-t-0">
              <p className="text-xs font-medium text-[#71717A]">My Open Tasks</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#09090B] tabular-nums">
                {summary.myAssignedTasks.length}
              </p>
              <p className="mt-1 text-xs text-[#71717A]">Assigned to you</p>
            </div>

            <div className="p-5 sm:border-l sm:border-t sm:border-[#E4E4E7] lg:border-l-0 lg:border-t-0">
              <p className="text-xs font-medium text-[#71717A]">Unresolved Client Pins</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#B45309] tabular-nums">
                {summary.openAnnotations.length}
              </p>
              <p className="mt-1 text-xs text-[#71717A]">Feedback items to address</p>
            </div>
          </>
        )}
      </section>

      {/* MEMBER FOCUS: My Assigned Tasks + Open Client Visual Pins (Hairline rows, zero nested cards) */}
      {!canSeeFinancials && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="border-b border-[#E4E4E7] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#09090B]">My Assigned Tasks</h2>
            </div>
            {summary.myAssignedTasks.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[#71717A]">
                All caught up — no open tasks assigned to you.
              </p>
            ) : (
              <div className="divide-y divide-[#F4F4F5]">
                {summary.myAssignedTasks.map((t) => (
                  <Link
                    key={t.id}
                    href={`/projects/${t.milestone.project.id}?tab=milestones`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#09090B]">{t.title}</p>
                      <p className="mt-0.5 truncate text-xs text-[#71717A]">
                        {t.milestone.project.title} · {t.milestone.title}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusBadge status={t.priority} />
                      <StatusBadge status={t.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="border-b border-[#E4E4E7] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#09090B]">Open Client Visual Pins</h2>
            </div>
            {summary.openAnnotations.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[#71717A]">
                Zero unresolved visual pins right now.
              </p>
            ) : (
              <div className="divide-y divide-[#F4F4F5]">
                {summary.openAnnotations.map((a) => (
                  <Link
                    key={a.id}
                    href={`/projects/${a.version.deliverable.project.id}?tab=deliverables&deliverable=${a.version.deliverable.id}`}
                    className="block px-5 py-3.5 transition-colors hover:bg-[#FAFAFA]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#09090B]">
                        {a.version.deliverable.title} · V{a.version.versionNumber}
                      </span>
                      <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums">
                        ({Math.round(a.xPercent)}%, {Math.round(a.yPercent)}%)
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-[#52525B]">
                      {a.author.name}: {a.content}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Priority Action Strip: Pending BD Payment Verifications (OWNER / ADMIN) */}
      {canSeeFinancials && summary.invoicesPendingVerification.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-[#FDE68A] bg-white">
          <div className="flex items-center justify-between border-b border-[#FDE68A]/70 bg-[#FFFBEB] px-5 py-3">
            <h2 className="text-xs font-semibold text-[#B45309]">
              Payment Proofs Awaiting Verification ({summary.invoicesPendingVerification.length})
            </h2>
            <span className="text-[11px] text-[#B45309]">1-click settlement</span>
          </div>
          <div className="divide-y divide-[#F4F4F5]">
            {summary.invoicesPendingVerification.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#09090B]">
                      {inv.invoiceNumber}
                    </span>
                    <StatusBadge status={inv.paymentMethod} />
                    {inv.trxId && (
                      <span className="font-mono text-xs text-[#52525B]">TrxID {inv.trxId}</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#09090B]">
                    {inv.project.client.companyName || inv.project.client.name} — {inv.project.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#71717A] tabular-nums">
                    {formatCurrency(inv.amount, inv.currency)} · Due {formatDate(inv.dueDate)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/projects/${inv.project.id}?tab=invoices`}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                  >
                    Project
                  </Link>
                  <QuickVerifyInvoiceButton
                    invoice={{
                      id: inv.id,
                      invoiceNumber: inv.invoiceNumber,
                      amount: inv.amount,
                      currency: inv.currency,
                      paymentMethod: inv.paymentMethod,
                      trxId: inv.trxId,
                      proofSignedUrl: inv.proofSignedUrl,
                      projectTitle: inv.project.title,
                      clientName: inv.project.client.companyName || inv.project.client.name,
                    }}
                    canVerify={canSeeFinancials}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Content: Hairline Lists (65% less box clutter) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Active Projects */}
          <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#09090B]">Active Projects</h2>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] transition hover:text-[#09090B]"
              >
                All projects
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-[#F4F4F5]">
              {summary.activeProjects.map((project) => {
                const progress =
                  project.milestonesTotal > 0
                    ? Math.round((project.milestonesCompleted / project.milestonesTotal) * 100)
                    : 0;
                return (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="block px-5 py-4 transition-colors hover:bg-[#FAFAFA]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#09090B]">
                          {project.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#71717A]">
                          {project.client.companyName || project.client.name} · Due{" "}
                          {formatDate(project.dueDate)}
                        </p>
                      </div>
                      <StatusBadge status={project.mode} />
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${progress}%`,
                            backgroundColor: "var(--brand-accent)",
                          }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                        {project.usedRevisions}/{project.maxRevisions} rev
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Deliverables in Review */}
          <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="border-b border-[#E4E4E7] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#09090B]">Deliverables in Review</h2>
            </div>
            {summary.deliverablesAwaitingReview.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[#71717A]">
                No deliverables awaiting review right now.
              </p>
            ) : (
              <div className="divide-y divide-[#F4F4F5]">
                {summary.deliverablesAwaitingReview.map((d) => (
                  <Link
                    key={d.id}
                    href={`/projects/${d.project.id}?tab=deliverables&deliverable=${d.id}`}
                    className="flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA]"
                  >
                    {d.latestVersion?.signedUrl && d.type === "FILE" ? (
                      <img
                        src={d.latestVersion.signedUrl}
                        alt={d.title}
                        className="h-11 w-16 shrink-0 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] text-[11px] text-[#A1A1AA]">
                        Embed
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#09090B]">
                        {d.title}{" "}
                        <span className="font-mono text-xs text-[#71717A]">
                          V{d.currentVersion}
                        </span>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#71717A]">
                        {d.project.client.companyName || d.project.client.name} · {d.project.title}
                      </p>
                    </div>
                    <StatusBadge status={d.status} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Immutable Audit Stream */}
        <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#09090B]">Recent Activity</h2>
            <Link
              href="/activity"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] transition hover:text-[#09090B]"
            >
              Full log
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-[#F4F4F5]">
            {summary.recentActivity.slice(0, 8).map((ev) => (
              <div key={ev.id} className="flex items-start gap-3 px-5 py-3">
                <div className="mt-0.5 shrink-0">
                  {ev.action.includes("APPROVED") || ev.action.includes("PAID") ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#047857]" />
                  ) : (
                    <Activity className="h-3.5 w-3.5 text-[#A1A1AA]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs leading-relaxed text-[#09090B]">
                    <span className="font-medium">{ev.actor.name}</span>{" "}
                    <span className="text-[#52525B]">
                      {ev.action.toLowerCase().replace(/_/g, " ")}
                    </span>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#71717A]">
                    {ev.project ? ev.project.title : ev.entityType} ·{" "}
                    {formatRelativeTime(ev.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
