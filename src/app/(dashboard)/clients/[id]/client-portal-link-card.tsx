"use client";

import * as React from "react";
import { Check, CheckCircle2, Copy, Link2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ClientPortalLinkCard({
  clientId,
  clientEmail,
  workspaceSlug,
}: {
  clientId: string;
  clientEmail: string;
  workspaceSlug: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [sentResult, setSentResult] = React.useState<{
    message: string;
    devMagicLink?: string;
  } | null>(null);

  const relativePortalUrl = `/login?workspace=${encodeURIComponent(
    workspaceSlug
  )}&email=${encodeURIComponent(clientEmail)}`;

  async function handleCopy() {
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${relativePortalUrl}`
        : relativePortalUrl;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSendMagicLink() {
    setSending(true);
    setSentResult(null);
    try {
      const res = await fetch(`/api/v1/clients/${clientId}/invite`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        setSentResult({
          message: data.message || `Magic link sent to ${clientEmail}`,
          devMagicLink: data.devMagicLink,
        });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={handleCopy}>
          {copied ? (
            <>
              <Check className="mr-1.5 h-3.5 w-3.5 text-[#047857]" />
              Copied Branded Link
            </>
          ) : (
            <>
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              Copy Branded Portal Link
            </>
          )}
        </Button>
        <Button size="sm" variant="accent" loading={sending} onClick={handleSendMagicLink}>
          <Send className="mr-1.5 h-3.5 w-3.5" />
          Send Magic Link
        </Button>
      </div>
      <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#52525B]">
        <Link2 className="h-3 w-3 text-[#A1A1AA]" />
        <span className="max-w-[280px] truncate">{relativePortalUrl}</span>
      </div>
      {sentResult && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs text-[#047857]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{sentResult.message}</span>
          {sentResult.devMagicLink && (
            <a
              href={sentResult.devMagicLink}
              className="font-semibold underline hover:no-underline"
            >
              Open Dev Link →
            </a>
          )}
        </div>
      )}
    </div>
  );
}
