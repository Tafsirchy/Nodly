"use client";

import * as React from "react";
import type { MemberRole } from "@prisma/client";
import { ArrowRightLeft, Check, ChevronDown, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { DEMO_PERSONAS, type DemoPersona } from "@/lib/demo";
import { cn } from "@/lib/utils";

export interface DemoBannerProps {
  currentEmail?: string;
  currentRole?: MemberRole;
  className?: string;
}

/**
 * Calm, ultra-slim Demo Sandbox bar (36px).
 * Uses a single compact dropdown instead of 5 competing buttons to eliminate visual noise.
 * Returns null completely when NEXT_PUBLIC_DEMO_MODE !== "true".
 */
export function DemoBanner({ currentEmail, currentRole, className }: DemoBannerProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [switchingEmail, setSwitchingEmail] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
    return null;
  }

  const activePersona = DEMO_PERSONAS.find(
    (p) => (currentEmail && p.email === currentEmail) || (!currentEmail && p.role === currentRole)
  );

  async function handleSwitch(persona: DemoPersona) {
    if (switchingEmail) return;
    if (currentEmail && persona.email === currentEmail) {
      setOpen(false);
      return;
    }

    setSwitchingEmail(persona.email);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/demo-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: persona.email }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not switch demo persona.");
      }

      const data = (await res.json().catch(() => ({}))) as { redirectTo?: string };
      const target = data.redirectTo || persona.redirectTo || "/dashboard";
      setOpen(false);
      // Single clean navigation (avoids wasted router.refresh() before full load)
      window.location.assign(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Switch failed.");
      setSwitchingEmail(null);
    }
  }

  return (
    <div
      role="region"
      aria-label="Demo Role Switcher"
      className={cn(
        "relative z-40 w-full border-b border-[#E4E4E7] bg-[#F4F4F5]/90 text-[#09090B] backdrop-blur-xs",
        className
      )}
    >
      <div className="mx-auto flex h-9 items-center justify-between gap-3 px-4 text-xs sm:px-6">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: "var(--brand-accent)" }}
            aria-hidden="true"
          />
          <span className="font-medium text-[#52525B]">Demo Mode</span>
          {activePersona && (
            <span className="hidden truncate text-[#71717A] sm:inline">
              · Viewing as <strong className="font-medium text-[#09090B]">{activePersona.title}</strong>
            </span>
          )}
          {error && (
            <span className="truncate font-medium text-[#BE123C]" role="alert">
              · {error}
            </span>
          )}
        </div>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            disabled={Boolean(switchingEmail)}
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 text-[11px] font-medium text-[#09090B] transition-colors hover:border-[#D4D4D8] hover:bg-[#FAFAFA] cursor-pointer disabled:opacity-60"
          >
            {switchingEmail ? (
              <Loader2 className="h-3 w-3 animate-spin text-[#52525B]" />
            ) : (
              <ArrowRightLeft className="h-3 w-3 text-[#71717A]" />
            )}
            <span>{activePersona ? activePersona.title : "Switch Role"}</span>
            <ChevronDown className="h-3 w-3 text-[#71717A]" />
          </button>

          {open && (
            <div className="absolute right-0 mt-1.5 w-72 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-[0_8px_24px_rgba(9,9,11,0.08)]">
              <p className="px-2.5 py-1.5 text-[11px] font-medium text-[#71717A]">
                Switch perspective (live BetterAuth session)
              </p>
              <div className="space-y-0.5">
                {DEMO_PERSONAS.map((persona) => {
                  const isCurrent = currentEmail === persona.email;
                  return (
                    <button
                      key={persona.email}
                      type="button"
                      onClick={() => handleSwitch(persona)}
                      className={cn(
                        "flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer",
                        isCurrent ? "bg-[#F4F4F5]" : "hover:bg-[#FAFAFA]"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#09090B]">{persona.title}</p>
                        <p className="truncate text-[11px] text-[#71717A]">{persona.name}</p>
                      </div>
                      {isCurrent && (
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: "var(--brand-accent)" }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
