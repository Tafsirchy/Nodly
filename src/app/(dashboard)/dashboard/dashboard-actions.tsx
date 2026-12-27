"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";

interface QuickVerifyInvoiceButtonProps {
  invoice: {
    id: string;
    invoiceNumber: string;
    amount: number;
    currency: string;
    paymentMethod: string;
    trxId: string | null;
    proofSignedUrl: string | null;
    projectTitle: string;
    clientName: string;
  };
  canVerify: boolean;
}

export function QuickVerifyInvoiceButton({
  invoice,
  canVerify,
}: QuickVerifyInvoiceButtonProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [rejecting, setRejecting] = React.useState(false);
  const [rejectionNote, setRejectionNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleAction(action: "APPROVE" | "REJECT") {
    if (action === "REJECT" && !rejectionNote.trim()) {
      setError("Please provide a reason so the client knows what to fix.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/invoices/${invoice.id}/mark-paid`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "APPROVE"
            ? { action: "APPROVE" }
            : { action: "REJECT", rejectionNote: rejectionNote.trim() }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update invoice.");
        return;
      }
      setOpen(false);
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error updating invoice.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant={canVerify ? "accent" : "outline"}
        onClick={() => setOpen(true)}
      >
        {canVerify ? "Verify Proof" : "View Proof"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Verify Local Payment — {invoice.invoiceNumber}</DialogTitle>
            <DialogDescription>
              {invoice.clientName} · {invoice.projectTitle}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 text-xs">
              <div>
                <p className="text-[#52525B]">Amount</p>
                <p className="mt-0.5 text-sm font-semibold text-[#09090B]">
                  {formatCurrency(invoice.amount, invoice.currency)}
                </p>
              </div>
              <div>
                <p className="text-[#52525B]">Method &amp; TrxID</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-[#09090B]">
                  {invoice.paymentMethod} · {invoice.trxId || "—"}
                </p>
              </div>
            </div>

            {invoice.proofSignedUrl ? (
              <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]">
                <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-white px-3.5 py-2 text-xs text-[#52525B]">
                  <span>Uploaded Payment Proof</span>
                  <a
                    href={invoice.proofSignedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--brand-accent)] hover:underline"
                  >
                    Open full
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="flex max-h-80 items-center justify-center p-3">
                  <img
                    src={invoice.proofSignedUrl}
                    alt={`Payment proof for ${invoice.invoiceNumber}`}
                    className="max-h-72 w-auto rounded-lg border border-[#E4E4E7] object-contain"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[#E4E4E7] p-4 text-center text-xs text-[#52525B]">
                No proof image attached — verify using TrxID{" "}
                <span className="font-mono font-semibold text-[#09090B]">{invoice.trxId}</span>.
              </div>
            )}

            {rejecting && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#09090B]">
                  Rejection Reason (shown to client)
                </label>
                <Textarea
                  value={rejectionNote}
                  onChange={(e) => setRejectionNote(e.target.value)}
                  placeholder="e.g., TrxID did not match bKash merchant statement. Please double-check."
                  rows={2}
                />
              </div>
            )}

            {error && (
              <p className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]">
                {error}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2">
            {canVerify ? (
              rejecting ? (
                <>
                  <Button variant="outline" size="sm" onClick={() => setRejecting(false)}>
                    Back
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busy}
                    onClick={() => handleAction("REJECT")}
                  >
                    Confirm Rejection
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => setRejecting(true)}
                  >
                    <XCircle className="mr-1.5 h-3.5 w-3.5 text-[#BE123C]" />
                    Reject Proof
                  </Button>
                  <Button
                    variant="accent"
                    size="sm"
                    loading={busy}
                    onClick={() => handleAction("APPROVE")}
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    Approve &amp; Mark Paid
                  </Button>
                </>
              )
            ) : (
              <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
                Close
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
