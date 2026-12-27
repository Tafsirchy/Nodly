"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { InvoiceStatus, PaymentMethod, ProjectMode } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";

// ============================================================================
// 1. NEW CLIENT MODAL
// ============================================================================

export interface NewClientModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (client?: { id: string; name: string }) => void;
}

export function NewClientModal({
  open,
  onOpenChange,
  onSuccess,
}: NewClientModalProps) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setName("");
      setCompanyName("");
      setEmail("");
      setPhone("");
      setError(null);
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim() || undefined,
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not create client.");
      }

      onOpenChange(false);
      onSuccess?.(data.client ?? data.data ?? data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create client.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Client</DialogTitle>
          <DialogDescription>
            Create a client profile with a dedicated white-label portal invitation token.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="nodly-client-name">
              Contact Name <span className="text-[#BE123C]">*</span>
            </Label>
            <Input
              id="nodly-client-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Nadia Karim"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nodly-client-company">Company / Brand</Label>
            <Input
              id="nodly-client-company"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g., Aranya Botanicals"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nodly-client-email">
                Email <span className="text-[#BE123C]">*</span>
              </Label>
              <Input
                id="nodly-client-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nadia@brand.co"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nodly-client-phone">Phone (optional)</Label>
              <Input
                id="nodly-client-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+880 1711-000000"
              />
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

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="ink" loading={submitting}>
              Create Client
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 2. NEW PROJECT MODAL
// ============================================================================

export interface ClientOption {
  id: string;
  name: string;
  companyName?: string | null;
}

export interface NewProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientOption[];
  defaultClientId?: string;
  onSuccess?: (project?: { id: string; title: string }) => void;
}

export function NewProjectModal({
  open,
  onOpenChange,
  clients,
  defaultClientId,
  onSuccess,
}: NewProjectModalProps) {
  const router = useRouter();
  const [clientId, setClientId] = React.useState(defaultClientId ?? clients[0]?.id ?? "");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [mode, setMode] = React.useState<ProjectMode>("DESIGN");
  const [maxRevisions, setMaxRevisions] = React.useState("3");
  const [stagingUrl, setStagingUrl] = React.useState("");
  const [retainerHours, setRetainerHours] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setClientId(defaultClientId ?? clients[0]?.id ?? "");
      setTitle("");
      setDescription("");
      setMode("DESIGN");
      setMaxRevisions("3");
      setStagingUrl("");
      setRetainerHours("");
      setDueDate("");
      setError(null);
    }
  }, [open, defaultClientId, clients]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) {
      setError("Please select a client for this project.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const parsedRevisions = Math.max(1, Math.min(20, Number(maxRevisions) || 3));
      const parsedHours = retainerHours ? Number(retainerHours) : undefined;

      const res = await fetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          title: title.trim(),
          description: description.trim() || undefined,
          mode,
          maxRevisions: parsedRevisions,
          stagingUrl: mode === "WEB" && stagingUrl.trim() ? stagingUrl.trim() : undefined,
          retainerHours:
            mode === "RETAINER" && parsedHours && Number.isFinite(parsedHours)
              ? parsedHours
              : undefined,
          dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not create project.");
      }

      onOpenChange(false);
      onSuccess?.(data.project ?? data.data ?? data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create New Project</DialogTitle>
          <DialogDescription>
            Set up a client-facing project room with revision guardrails, milestones, and billing.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="nodly-project-client">
              Client <span className="text-[#BE123C]">*</span>
            </Label>
            <Select
              id="nodly-project-client"
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            >
              {clients.length === 0 ? (
                <option value="">No clients available — add a client first</option>
              ) : (
                clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName ? `${c.companyName} (${c.name})` : c.name}
                  </option>
                ))
              )}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nodly-project-title">
              Project Title <span className="text-[#BE123C]">*</span>
            </Label>
            <Input
              id="nodly-project-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Brand Identity & Packaging Refresh"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nodly-project-desc">Scope Summary</Label>
            <Textarea
              id="nodly-project-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key deliverables, goals, and timeline notes..."
              className="min-h-[72px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="nodly-project-mode">Project Mode</Label>
              <Select
                id="nodly-project-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as ProjectMode)}
              >
                <option value="DESIGN">Design</option>
                <option value="WEB">Web Build</option>
                <option value="RETAINER">Retainer</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nodly-project-revisions">Max Revisions</Label>
              <Input
                id="nodly-project-revisions"
                type="number"
                min={1}
                max={20}
                required
                value={maxRevisions}
                onChange={(e) => setMaxRevisions(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nodly-project-due">Target Due Date</Label>
              <Input
                id="nodly-project-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {mode === "WEB" && (
            <div className="space-y-1.5">
              <Label htmlFor="nodly-project-staging">Staging URL (optional)</Label>
              <Input
                id="nodly-project-staging"
                type="url"
                value={stagingUrl}
                onChange={(e) => setStagingUrl(e.target.value)}
                placeholder="https://staging.client-site.vercel.app"
              />
            </div>
          )}

          {mode === "RETAINER" && (
            <div className="space-y-1.5">
              <Label htmlFor="nodly-project-hours">Monthly Retainer Hours</Label>
              <Input
                id="nodly-project-hours"
                type="number"
                min={1}
                value={retainerHours}
                onChange={(e) => setRetainerHours(e.target.value)}
                placeholder="e.g., 40"
              />
            </div>
          )}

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
            <Button
              type="submit"
              variant="ink"
              loading={submitting}
              disabled={clients.length === 0}
            >
              Create Project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 3. NEW INVOICE MODAL
// ============================================================================

export interface NewInvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectTitle?: string;
  defaultCurrency?: "BDT" | "USD";
  onSuccess?: (invoice?: { id: string; invoiceNumber: string }) => void;
}

export function NewInvoiceModal({
  open,
  onOpenChange,
  projectId,
  projectTitle,
  defaultCurrency = "BDT",
  onSuccess,
}: NewInvoiceModalProps) {
  const router = useRouter();
  const [invoiceNumber, setInvoiceNumber] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [currency, setCurrency] = React.useState<"BDT" | "USD">(defaultCurrency);
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>(
    defaultCurrency === "USD" ? "STRIPE" : "BKASH"
  );
  const [status, setStatus] = React.useState<InvoiceStatus>("SENT");
  const [dueDate, setDueDate] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      const suffix = String(Math.floor(1000 + Math.random() * 9000));
      setInvoiceNumber(`INV-${new Date().getFullYear()}-${suffix}`);
      setDescription("");
      setAmount("");
      setCurrency(defaultCurrency);
      setPaymentMethod(defaultCurrency === "USD" ? "STRIPE" : "BKASH");
      setStatus("SENT");
      const inSevenDays = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);
      setDueDate(inSevenDays);
      setError(null);
    }
  }, [open, defaultCurrency]);

  function handlePaymentMethodChange(next: PaymentMethod) {
    setPaymentMethod(next);
    if (next === "STRIPE" && currency === "BDT") {
      setCurrency("USD");
    } else if (next !== "STRIPE" && currency === "USD") {
      setCurrency("BDT");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Please enter a valid positive invoice amount.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/invoices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: invoiceNumber.trim() || undefined,
          description: description.trim() || undefined,
          amount: numericAmount,
          currency,
          paymentMethod,
          status,
          dueDate: dueDate ? new Date(dueDate).toISOString() : new Date().toISOString(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not create invoice.");
      }

      onOpenChange(false);
      onSuccess?.(data.invoice ?? data.data ?? data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create invoice.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Issue New Invoice</DialogTitle>
          <DialogDescription>
            {projectTitle
              ? `Bill your client for ${projectTitle} via Stripe, bKash, Nagad, or Bank Transfer.`
              : "Generate a hybrid local or international invoice for this project."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nodly-inv-number">Invoice Number</Label>
              <Input
                id="nodly-inv-number"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nodly-inv-due">
                Due Date <span className="text-[#BE123C]">*</span>
              </Label>
              <Input
                id="nodly-inv-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nodly-inv-desc">Line Item / Milestone Description</Label>
            <Input
              id="nodly-inv-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Milestone 2 — Brand Guidelines & Packaging Artwork"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="nodly-inv-amount">
                Amount <span className="text-[#BE123C]">*</span>
              </Label>
              <Input
                id="nodly-inv-amount"
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={currency === "BDT" ? "45000" : "1200"}
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nodly-inv-currency">Currency</Label>
              <Select
                id="nodly-inv-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as "BDT" | "USD")}
              >
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="nodly-inv-method">Payment Method</Label>
              <Select
                id="nodly-inv-method"
                value={paymentMethod}
                onChange={(e) => handlePaymentMethodChange(e.target.value as PaymentMethod)}
              >
                <option value="BKASH">bKash (BD Manual)</option>
                <option value="NAGAD">Nagad (BD Manual)</option>
                <option value="BANK_TRANSFER">Bank Transfer (BEFTN / NPSB)</option>
                <option value="STRIPE">Stripe (Global Card)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nodly-inv-status">Initial Status</Label>
              <Select
                id="nodly-inv-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
              >
                <option value="SENT">Sent (Ready for Client)</option>
                <option value="DRAFT">Draft (Agency Only)</option>
              </Select>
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

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="accent" loading={submitting}>
              Issue Invoice
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
