"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { InvoiceStatus, PaymentMethod } from "@prisma/client";
import {
  AlertCircle,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  FileImage,
  Landmark,
  Smartphone,
  Upload,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import {
  bdManualPaymentDriver,
  type BdManualMethod,
  type BdPaymentInstruction,
} from "@/lib/adapters/payment/bd-manual.driver";
import { cn, formatBytes, formatCurrency, formatDate } from "@/lib/utils";

export interface InvoiceActionItem {
  id: string;
  invoiceNumber: string;
  description?: string | null;
  amount: number | string;
  currency: string;
  paymentMethod: PaymentMethod;
  status: InvoiceStatus;
  dueDate: string | Date;
  trxId?: string | null;
  rejectionNote?: string | null;
}

export interface InvoicePaymentPanelProps {
  invoice: InvoiceActionItem;
  bdPaymentInstructions?: Record<BdManualMethod, BdPaymentInstruction>;
  onSuccess?: () => void;
  onClose?: () => void;
  className?: string;
}

export function InvoicePaymentPanel({
  invoice,
  bdPaymentInstructions,
  onSuccess,
  onClose,
  className,
}: InvoicePaymentPanelProps) {
  const router = useRouter();
  const initialManual: BdManualMethod = bdManualPaymentDriver.isManualMethod(invoice.paymentMethod)
    ? invoice.paymentMethod
    : "BKASH";
  const [selectedMethod, setSelectedMethod] = React.useState<BdManualMethod>(initialManual);
  const [trxId, setTrxId] = React.useState(invoice.trxId ?? "");
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadStep, setUploadStep] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const isManualFlow = invoice.paymentMethod !== "STRIPE";
  const manualMethod: BdManualMethod | null = isManualFlow ? selectedMethod : null;
  const allInstructions =
    bdPaymentInstructions ?? bdManualPaymentDriver.getAllInstructions();
  const instructions = manualMethod ? allInstructions[manualMethod] : null;

  async function handleCopyAccount(accountNumber: string) {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }

  async function handleStripeCheckout() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/invoices/${invoice.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = (await res.json().catch(() => ({}))) as {
        data?: { checkoutUrl?: string; url?: string };
        checkoutUrl?: string;
        url?: string;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || "Unable to initialize Stripe checkout.");
      }

      const redirectUrl = data.data?.checkoutUrl ?? data.data?.url ?? data.checkoutUrl ?? data.url;
      if (!redirectUrl) {
        throw new Error("Stripe checkout URL was not returned.");
      }

      window.location.assign(redirectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment checkout failed.");
      setSubmitting(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualMethod) return;

    const validation = bdManualPaymentDriver.validateTrxId(manualMethod, trxId);
    if (!validation.valid) {
      setError(validation.error || "Please enter a valid Transaction ID.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      let proofFileKey: string | undefined;

      if (proofFile) {
        setUploadStep("Requesting secure upload link...");
        const presignRes = await fetch("/api/v1/storage/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: proofFile.name,
            contentType: proofFile.type || "image/png",
            fileSize: proofFile.size,
            folder: "proofs",
          }),
        });

        const presignData = (await presignRes.json().catch(() => ({}))) as {
          uploadUrl?: string;
          fileKey?: string;
          error?: string;
        };

        if (!presignRes.ok || !presignData.uploadUrl || !presignData.fileKey) {
          throw new Error(presignData.error || "Failed to obtain upload URL.");
        }

        setUploadStep("Uploading payment screenshot...");
        const putRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": proofFile.type || "application/octet-stream",
          },
          body: proofFile,
        });

        if (!putRes.ok) {
          throw new Error("Failed to upload payment proof file.");
        }

        proofFileKey = presignData.fileKey;
      }

      setUploadStep("Submitting payment proof for verification...");
      const submitRes = await fetch(`/api/v1/invoices/${invoice.id}/submit-proof`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: manualMethod,
          trxId: trxId.trim(),
          proofFileKey,
        }),
      });

      const submitData = (await submitRes.json().catch(() => ({}))) as { error?: string };
      if (!submitRes.ok) {
        throw new Error(submitData.error || "Failed to submit payment proof.");
      }

      setUploadStep(null);
      onSuccess?.();
      onClose?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit payment proof.");
      setUploadStep(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Invoice Summary Strip */}
      <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#09090B]">
                {invoice.invoiceNumber}
              </span>
              <StatusBadge status={invoice.paymentMethod} />
              <StatusBadge status={invoice.status} />
            </div>
            {invoice.description && (
              <p className="mt-1 text-xs text-[#52525B]">{invoice.description}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold tracking-[-0.02em] text-[#09090B]">
              {formatCurrency(invoice.amount, invoice.currency)}
            </p>
            <p className="text-[11px] text-[#71717A]">
              Due {formatDate(invoice.dueDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Previous Rejection Notice (Calm Amber) */}
      {invoice.rejectionNote && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#B45309]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Previous submission needed attention</p>
            <p className="mt-0.5">{invoice.rejectionNote}</p>
          </div>
        </div>
      )}

      {/* STRIPE FLOW */}
      {invoice.paymentMethod === "STRIPE" ? (
        <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#09090B]">
                Instant Online Payment via Stripe
              </h4>
              <p className="mt-1 text-xs text-[#52525B] leading-relaxed">
                Pay securely with Visa, Mastercard, or Apple Pay. Your invoice is marked as Paid
                automatically upon confirmation.
              </p>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {onClose && (
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
            )}
            <Button
              type="button"
              variant="accent"
              loading={submitting}
              onClick={handleStripeCheckout}
            >
              <span>Pay Online via Stripe</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : instructions ? (
        /* BANGLADESH MANUAL HYBRID BILLING FLOW */
        <form onSubmit={handleManualSubmit} className="space-y-4">
          {/* Flexible 3-way BD Method Switcher */}
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-[#52525B]">
              Choose Bangladesh Payment Channel
            </p>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-1 text-xs">
              {(
                [
                  { id: "BKASH", label: "bKash" },
                  { id: "NAGAD", label: "Nagad" },
                  { id: "BANK_TRANSFER", label: "Bank Transfer" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMethod(m.id);
                    setError(null);
                  }}
                  className={cn(
                    "rounded-md py-1.5 font-medium transition cursor-pointer",
                    selectedMethod === m.id
                      ? "bg-white text-[#09090B] shadow-xs"
                      : "text-[#52525B] hover:text-[#09090B]"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Merchant Payment Instructions Card */}
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B]">
              {selectedMethod === "BANK_TRANSFER" ? (
                <Landmark className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
              ) : (
                <Smartphone className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
              )}
              <span>{instructions.label}</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-[#71717A]">Merchant / Account Name</p>
                <p className="mt-0.5 font-medium text-[#09090B]">{instructions.accountTitle}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#71717A]">Account Type / Branch</p>
                <p className="mt-0.5 font-medium text-[#09090B]">{instructions.branchOrType}</p>
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-2.5">
                <div>
                  <p className="text-[11px] text-[#71717A]">Account Number</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold tracking-tight text-[#09090B]">
                    {instructions.accountNumber}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopyAccount(instructions.accountNumber)}
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Number
                    </>
                  )}
                </Button>
              </div>
            </div>

            <p className="text-xs text-[#52525B] leading-relaxed">
              {instructions.instructions}
            </p>
          </div>

          {/* TrxID Field */}
          <div className="space-y-1.5">
            <Label htmlFor="nodly-trx-id">
              Transaction ID (TrxID / Reference) <span className="text-[#BE123C]">*</span>
            </Label>
            <Input
              id="nodly-trx-id"
              required
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder={
                invoice.paymentMethod === "BKASH"
                  ? "e.g., BKH89A21XZ"
                  : invoice.paymentMethod === "NAGAD"
                  ? "e.g., NGD72K90LP"
                  : "e.g., NPSB-20260401-8841"
              }
              className="font-mono"
            />
          </div>

          {/* Optional Payment Proof Screenshot Upload */}
          <div className="space-y-1.5">
            <Label htmlFor="nodly-proof-upload">
              Payment Proof Screenshot (optional)
            </Label>
            <input
              ref={fileInputRef}
              id="nodly-proof-upload"
              type="file"
              accept="image/*,.pdf"
              className="sr-only"
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                setProofFile(selected);
              }}
            />

            {proofFile ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileImage className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#09090B]">
                      {proofFile.name}
                    </p>
                    <p className="text-[11px] text-[#71717A]">{formatBytes(proofFile.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProofFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="rounded p-1 text-[#71717A] hover:bg-[#E4E4E7] hover:text-[#18181B] cursor-pointer"
                  aria-label="Remove proof file"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#D4D4D8] bg-[#FAFAFA] px-4 py-4 text-xs text-[#52525B] transition-colors hover:border-[var(--brand-accent)] hover:bg-[var(--brand-accent-soft)]/40 cursor-pointer"
              >
                <Upload className="h-4 w-4 text-[#71717A]" aria-hidden="true" />
                <span>Click to attach receipt screenshot (PNG, JPG, WebP or PDF)</span>
              </button>
            )}
          </div>

          {uploadStep && (
            <p className="text-xs font-medium text-[var(--brand-accent)]">{uploadStep}</p>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {onClose && (
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
            )}
            <Button type="submit" variant="accent" loading={submitting} disabled={!trxId.trim()}>
              Submit Payment Proof
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

export interface InvoiceUploaderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: InvoiceActionItem | null;
  bdPaymentInstructions?: Record<BdManualMethod, BdPaymentInstruction>;
  onSuccess?: () => void;
}

export function InvoiceUploader({
  open,
  onOpenChange,
  invoice,
  bdPaymentInstructions,
  onSuccess,
}: InvoiceUploaderProps) {
  if (!invoice) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Complete Invoice Payment</DialogTitle>
          <DialogDescription>
            {invoice.paymentMethod === "STRIPE"
              ? "Proceed to Stripe Checkout for instant verification."
              : "Send payment using your agency's account details below and submit your TrxID for quick verification."}
          </DialogDescription>
        </DialogHeader>

        <InvoicePaymentPanel
          invoice={invoice}
          bdPaymentInstructions={bdPaymentInstructions}
          onSuccess={onSuccess}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
