"use client";

import * as React from "react";
import type { InvoiceStatus, PaymentMethod } from "@prisma/client";
import { CreditCard, FileDown, Search, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QuickVerifyInvoiceButton } from "@/app/(dashboard)/dashboard/dashboard-actions";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination, usePagination } from "@/components/ui/pagination";
import { formatCurrency, formatDate } from "@/lib/utils";

interface AgencyInvoiceRow {
  id: string;
  invoiceNumber: string;
  description: string | null;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  trxId: string | null;
  proofSignedUrl: string | null;
  status: InvoiceStatus;
  dueDate: string | Date;
  paidAt: string | Date | null;
  projectId: string;
  projectTitle: string;
  clientName: string;
}

export function InvoicesClient({ invoices }: { invoices: AgencyInvoiceRow[] }) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<string>("ALL");
  const [query, setQuery] = React.useState("");
  const [sendingId, setSendingId] = React.useState<string | null>(null);

  const stats = React.useMemo(() => {
    let paidBdt = 0;
    let paidUsd = 0;
    let verifyingCount = 0;
    let openCount = 0;
    let overdueCount = 0;

    for (const inv of invoices) {
      if (inv.status === "PAID") {
        if (inv.currency === "BDT") paidBdt += inv.amount;
        else if (inv.currency === "USD") paidUsd += inv.amount;
      } else if (inv.status === "VERIFYING") {
        verifyingCount += 1;
        openCount += 1;
      } else if (inv.status === "OVERDUE") {
        overdueCount += 1;
        openCount += 1;
      } else if (inv.status === "SENT") {
        openCount += 1;
      }
    }
    return { paidBdt, paidUsd, verifyingCount, openCount, overdueCount };
  }, [invoices]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (filter !== "ALL" && inv.status !== filter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        inv.projectTitle.toLowerCase().includes(q) ||
        (inv.trxId && inv.trxId.toLowerCase().includes(q))
      );
    });
  }, [invoices, filter, query]);

  const pager = usePagination(filtered, 10, `${filter}:${query}`);

  async function handleSendDraft(id: string) {
    setSendingId(id);
    try {
      await fetch(`/api/v1/invoices/${id}/send`, { method: "PATCH" });
      router.refresh();
    } finally {
      setSendingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">Invoices</h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Unified billing across Stripe (USD) and Bangladesh local transfers (bKash, Nagad, Bank).
          </p>
        </div>
        <Link
          href="/projects"
          className="inline-flex h-9 items-center rounded-lg bg-[#18181B] px-3.5 text-xs font-medium text-white transition hover:bg-[#27272A]"
        >
          Issue from Project →
        </Link>
      </div>

      {/* Single Segmented Financial Strip */}
      <section className="grid divide-y divide-[#E4E4E7] overflow-hidden rounded-xl border border-[#E4E4E7] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <p className="text-xs font-medium text-[#71717A]">Collected (Paid)</p>
          <p className="mt-2 text-xl font-semibold text-[#09090B] tabular-nums">
            {formatCurrency(stats.paidBdt, "BDT")}
            {stats.paidUsd > 0 && (
              <span className="ml-1.5 text-sm font-medium text-[#71717A]">
                + {formatCurrency(stats.paidUsd, "USD")}
              </span>
            )}
          </p>
        </div>
        <div className="p-5 sm:border-l sm:border-[#E4E4E7] lg:border-l-0">
          <p className="text-xs font-medium text-[#71717A]">Awaiting Verification</p>
          <p className="mt-2 text-2xl font-semibold text-[#B45309] tabular-nums">
            {stats.verifyingCount}
          </p>
        </div>
        <div className="p-5 sm:border-t sm:border-[#E4E4E7] lg:border-t-0">
          <p className="text-xs font-medium text-[#71717A]">Open Invoices</p>
          <p className="mt-2 text-2xl font-semibold text-[#09090B] tabular-nums">
            {stats.openCount}
          </p>
        </div>
        <div className="p-5 sm:border-l sm:border-t sm:border-[#E4E4E7] lg:border-l-0 lg:border-t-0">
          <p className="text-xs font-medium text-[#71717A]">Overdue</p>
          <p
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              stats.overdueCount > 0 ? "text-[#BE123C]" : "text-[#09090B]"
            }`}
          >
            {stats.overdueCount}
          </p>
        </div>
      </section>

      {/* Filter Underline Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E4E7] pb-3">
        <div className="flex flex-wrap gap-4">
          {[
            { id: "ALL", label: `All (${invoices.length})` },
            { id: "VERIFYING", label: `Verifying (${stats.verifyingCount})` },
            { id: "SENT", label: "Sent" },
            { id: "OVERDUE", label: "Overdue" },
            { id: "PAID", label: "Paid" },
            { id: "DRAFT", label: "Draft" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`border-b-2 pb-1 text-xs font-medium transition cursor-pointer ${
                filter === t.id
                  ? "border-[#18181B] text-[#09090B]"
                  : "border-transparent text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#A1A1AA]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search invoice, client, TrxID..."
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Hairline Invoice Table Surface */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="No matching invoices"
          description="Try another filter or create a new invoice inside any project workspace."
        />
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="divide-y divide-[#F4F4F5]">
            {pager.pageItems.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#FAFAFA]"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#09090B]">
                      {inv.invoiceNumber}
                    </span>
                    <StatusBadge status={inv.status} />
                    <StatusBadge status={inv.paymentMethod} />
                    {inv.trxId && (
                      <span className="font-mono text-[11px] text-[#71717A]">
                        TrxID {inv.trxId}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#09090B]">
                    {inv.clientName} ·{" "}
                    <Link
                      href={`/projects/${inv.projectId}?tab=invoices`}
                      className="text-[#52525B] hover:text-[#09090B] hover:underline"
                    >
                      {inv.projectTitle}
                    </Link>
                  </p>
                  <p className="text-xs text-[#71717A]">
                    Due {formatDate(inv.dueDate)}
                    {inv.paidAt ? ` · Paid ${formatDate(inv.paidAt)}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-semibold text-[#09090B] tabular-nums">
                    {formatCurrency(inv.amount, inv.currency)}
                  </span>

                  <a
                    href={`/api/v1/invoices/${inv.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
                  >
                    <FileDown className="h-3.5 w-3.5 text-[#71717A]" />
                    PDF
                  </a>

                  {inv.status === "DRAFT" && (
                    <Button
                      size="sm"
                      variant="accent"
                      loading={sendingId === inv.id}
                      onClick={() => handleSendDraft(inv.id)}
                    >
                      <Send className="mr-1 h-3 w-3" />
                      Send
                    </Button>
                  )}

                  {inv.status === "VERIFYING" && (
                    <QuickVerifyInvoiceButton
                      invoice={{
                        id: inv.id,
                        invoiceNumber: inv.invoiceNumber,
                        amount: inv.amount,
                        currency: inv.currency,
                        paymentMethod: inv.paymentMethod,
                        trxId: inv.trxId,
                        proofSignedUrl: inv.proofSignedUrl,
                        projectTitle: inv.projectTitle,
                        clientName: inv.clientName,
                      }}
                      canVerify={true}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="px-5 pb-4">
            <Pagination
              page={pager.page}
              totalItems={pager.totalItems}
              pageSize={pager.pageSize}
              onPageChange={pager.setPage}
              itemLabel="invoices"
            />
          </div>
        </section>
      )}
    </div>
  );
}
