"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { ApprovalDecision } from "@prisma/client";
import { AlertTriangle, CheckCircle2, Lock, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ApprovalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deliverableId: string;
  deliverableTitle: string;
  versionId: string;
  versionNumber: number;
  usedRevisions: number;
  maxRevisions: number;
  isLocked?: boolean;
  onSuccess?: (decision: ApprovalDecision) => void;
}

export function ApprovalModal({
  open,
  onOpenChange,
  deliverableId,
  deliverableTitle,
  versionId,
  versionNumber,
  usedRevisions,
  maxRevisions,
  isLocked = false,
  onSuccess,
}: ApprovalModalProps) {
  const router = useRouter();
  const [mode, setMode] = React.useState<ApprovalDecision>("APPROVED");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const revisionsExhausted = usedRevisions >= maxRevisions;
  const remainingRevisions = Math.max(0, maxRevisions - usedRevisions);
  const usageRatio = maxRevisions > 0 ? Math.min(100, (usedRevisions / maxRevisions) * 100) : 100;

  React.useEffect(() => {
    if (open) {
      setMode("APPROVED");
      setReason("");
      setError(null);
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked) return;

    if (mode === "CHANGES_REQUESTED") {
      if (revisionsExhausted) {
        setError("Revision budget has been fully used for this project.");
        return;
      }
      if (!reason.trim()) {
        setError("Please describe the specific changes you are requesting.");
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/deliverables/${deliverableId}/approvals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId,
          decision: mode,
          reason: reason.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not record your decision.");
      }

      onOpenChange(false);
      onSuccess?.(mode);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit decision.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="ink" className="font-mono text-[11px]">
              V{versionNumber}
            </Badge>
            <Badge variant="accent">Deliverable Sign-Off</Badge>
          </div>
          <DialogTitle className="mt-1">{deliverableTitle}</DialogTitle>
          <DialogDescription>
            Review the current version and either give your formal approval or request a revision
            round within your project scope.
          </DialogDescription>
        </DialogHeader>

        {/* Revision Budget Meter */}
        <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#3F3F46]">Project Revision Budget</span>
            <span
              className={cn(
                "font-mono font-semibold",
                revisionsExhausted ? "text-[#B45309]" : "text-[#09090B]"
              )}
            >
              {usedRevisions} / {maxRevisions} used
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E4E4E7]">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                revisionsExhausted ? "bg-[#D97706]" : "bg-[var(--brand-accent)]"
              )}
              style={{ width: `${usageRatio}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[#71717A]">
            {revisionsExhausted
              ? "All included revision rounds have been used."
              : `${remainingRevisions} revision ${remainingRevisions === 1 ? "round" : "rounds"} remaining on this project.`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Two Distinct Decision Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setMode("APPROVED");
                setError(null);
              }}
              className={cn(
                "flex flex-col items-start rounded-xl border p-4 text-left transition-all cursor-pointer",
                mode === "APPROVED"
                  ? "border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/70 ring-2 ring-[var(--brand-accent)]/20"
                  : "border-[#E4E4E7] bg-white hover:border-[#D4D4D8]"
              )}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 text-[var(--brand-accent)] shrink-0"
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-[#09090B]">
                  Give the Nod
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#52525B] leading-relaxed">
                Approve &amp; permanently lock V{versionNumber} with a timestamped sign-off record.
              </p>
            </button>

            <button
              type="button"
              disabled={revisionsExhausted}
              onClick={() => {
                if (revisionsExhausted) return;
                setMode("CHANGES_REQUESTED");
                setError(null);
              }}
              className={cn(
                "flex flex-col items-start rounded-xl border p-4 text-left transition-all",
                revisionsExhausted
                  ? "cursor-not-allowed border-[#E4E4E7] bg-[#F4F4F5] opacity-65"
                  : mode === "CHANGES_REQUESTED"
                  ? "cursor-pointer border-[#F59E0B] bg-[#FFFBEB] ring-2 ring-[#FDE68A]"
                  : "cursor-pointer border-[#E4E4E7] bg-white hover:border-[#FDE68A] hover:bg-[#FFFBEB]/40"
              )}
            >
              <div className="flex items-center gap-2">
                <RotateCcw
                  className={cn(
                    "h-4 w-4 shrink-0",
                    revisionsExhausted ? "text-[#71717A]" : "text-[#B45309]"
                  )}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-[#09090B]">
                  Request Revision
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#52525B] leading-relaxed">
                {revisionsExhausted
                  ? "Revision limit reached. Request additional scope or approve this version."
                  : `Uses 1 revision round (${usedRevisions + 1} of ${maxRevisions}). Requires change notes.`}
              </p>
            </button>
          </div>

          {/* Contextual Notice */}
          {mode === "APPROVED" ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#047857]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Approving permanently locks this deliverable so no further versions or pins can be
                altered, creating an immutable approval receipt.
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#B45309]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Requesting a revision consumes 1 round from your revision budget and notifies the
                agency team immediately.
              </span>
            </div>
          )}

          {/* Reason / Sign-off Note */}
          <div className="space-y-1.5">
            <Label htmlFor="nodly-approval-reason">
              {mode === "APPROVED" ? "Sign-off note (optional)" : "Revision instructions (required)"}
            </Label>
            <Textarea
              id="nodly-approval-reason"
              rows={3}
              required={mode === "CHANGES_REQUESTED"}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                mode === "APPROVED"
                  ? "Looks great — approved for production handoff!"
                  : "List the specific edits needed in the next version..."
              }
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]"
            >
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>

            {mode === "APPROVED" ? (
              <Button
                type="submit"
                variant="accent"
                loading={submitting}
                disabled={isLocked}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Give the Nod (Approve &amp; Lock)
              </Button>
            ) : (
              <Button
                type="submit"
                loading={submitting}
                disabled={isLocked || revisionsExhausted || !reason.trim()}
                className="border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] hover:border-[#FCD34D]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Request Revision
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
