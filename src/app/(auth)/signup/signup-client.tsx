"use client";

import * as React from "react";
import type { PlanType } from "@prisma/client";
import { ArrowRight, Check, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { deriveBrandPalette } from "@/lib/security";

const BRAND_SWATCHES = [
  { label: "Emerald", hex: "#0F766E" },
  { label: "Cobalt", hex: "#1D4ED8" },
  { label: "Terracotta", hex: "#B45309" },
  { label: "Forest", hex: "#166534" },
  { label: "Crimson", hex: "#BE123C" },
  { label: "Obsidian", hex: "#18181B" },
];

const PLAN_CARDS: { id: PlanType; name: string; price: string; summary: string }[] = [
  { id: "SOLO", name: "Solo", price: "$19/mo", summary: "1 seat · 3 projects" },
  { id: "TEAM", name: "Team", price: "$49/mo", summary: "5 seats · 15 projects" },
  { id: "AGENCY", name: "Agency", price: "$99/mo", summary: "Unlimited · Domain" },
];

export function SignupClient({ initialPlan }: { initialPlan: PlanType }) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [workspaceName, setWorkspaceName] = React.useState("");
  const [workspaceSlug, setWorkspaceSlug] = React.useState("");
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [plan, setPlan] = React.useState<PlanType>(initialPlan);
  const [brandColor, setBrandColor] = React.useState("#0F766E");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const palette = React.useMemo(() => deriveBrandPalette(brandColor), [brandColor]);

  function handleWorkspaceNameChange(val: string) {
    setWorkspaceName(val);
    if (!slugTouched) {
      setWorkspaceSlug(
        val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 48)
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          workspaceName: workspaceName.trim(),
          workspaceSlug: workspaceSlug.trim(),
          plan,
          brandColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create your workspace.");
        return;
      }
      window.location.assign(data.redirectTo || "/dashboard");
    } catch {
      setError("Network error creating workspace.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-dvh bg-white lg:h-dvh lg:grid-cols-12 lg:overflow-hidden">
      {/* LEFT: Zero-Scroll Focused Onboarding Column */}
      <div className="flex flex-col justify-between px-5 py-5 sm:px-8 lg:col-span-7 lg:h-dvh lg:px-12 lg:py-6">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center">
            <img src="/assets/logo-web.png" alt="Nodly" className="h-6 w-auto" />
          </Link>
          <p className="text-xs text-[#52525B]">
            Have a workspace?{" "}
            <Link href="/login" className="font-medium text-[#09090B] hover:underline">
              Sign in
            </Link>
          </p>
        </div>

        {/* Vertically Centered Compact Form (~440px tall — fits 720p+ with zero scroll) */}
        <form
          onSubmit={handleSubmit}
          className="mx-auto my-auto w-full max-w-[520px] space-y-3.5 py-6 lg:py-0"
        >
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#09090B]">
              Launch your agency portal
            </h1>
            <p className="mt-1 text-xs text-[#52525B]">
              White-labeled workspace ready in 60 seconds. No credit card required.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]"
            >
              {error}
            </div>
          )}

          {/* Row 1: Name + Email */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="su-name" className="mb-1 block text-xs font-medium text-[#09090B]">
                Your name
              </label>
              <input
                id="su-name"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Arafat Rahman"
                className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="su-email" className="mb-1 block text-xs font-medium text-[#09090B]">
                Work email
              </label>
              <input
                id="su-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Agency Name + Password */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="su-ws" className="mb-1 block text-xs font-medium text-[#09090B]">
                Agency / studio name
              </label>
              <input
                id="su-ws"
                required
                value={workspaceName}
                onChange={(e) => handleWorkspaceNameChange(e.target.value)}
                placeholder="Dhaka Craft Studio"
                className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="su-pass" className="mb-1 block text-xs font-medium text-[#09090B]">
                Password <span className="font-normal text-[#71717A]">(8+ chars)</span>
              </label>
              <input
                id="su-pass"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 3: Portal Slug + Compact Brand Accent Swatches */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="su-slug" className="mb-1 block text-xs font-medium text-[#09090B]">
                Portal URL slug
              </label>
              <input
                id="su-slug"
                required
                value={workspaceSlug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setWorkspaceSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
                placeholder="dhaka-craft"
                className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-3 font-mono text-xs text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none"
              />
            </div>
            <div>
              <span className="mb-1 block text-xs font-medium text-[#09090B]">
                Portal accent color
              </span>
              <div
                className="flex h-9 items-center gap-2 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3"
                role="group"
                aria-label="Choose portal accent color"
              >
                {BRAND_SWATCHES.map((s) => {
                  const active = brandColor === s.hex;
                  return (
                    <button
                      key={s.hex}
                      type="button"
                      onClick={() => setBrandColor(s.hex)}
                      aria-label={s.label}
                      aria-pressed={active}
                      title={s.label}
                      className={`h-5 w-5 rounded-full transition-transform cursor-pointer ${
                        active
                          ? "scale-110 ring-2 ring-[#09090B] ring-offset-1"
                          : "opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  );
                })}
                <span className="ml-auto font-mono text-[10px] text-[#71717A] hidden sm:inline">
                  {brandColor}
                </span>
              </div>
            </div>
          </div>

          {/* Row 4: Compact 3-Column Starting Plan Selector */}
          <div>
            <span className="mb-1 block text-xs font-medium text-[#09090B]">Starting plan</span>
            <div className="grid grid-cols-3 gap-2">
              {PLAN_CARDS.map((p) => {
                const selected = plan === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlan(p.id)}
                    aria-pressed={selected}
                    className={`rounded-lg border px-3 py-2 text-left transition cursor-pointer ${
                      selected
                        ? "border-[#18181B] bg-[#FAFAFA]"
                        : "border-[#E4E4E7] bg-white hover:border-[#D4D4D8]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#09090B]">{p.name}</span>
                      <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                        {p.price}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-[#71717A]">{p.summary}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#18181B] px-5 text-sm font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Creating workspace..." : "Create Agency Workspace"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {/* Subtle Legal Footnote */}
        <p className="text-center text-[11px] text-[#71717A] lg:text-left">
          By creating a workspace you agree to our{" "}
          <Link href="/terms" className="underline hover:text-[#09090B]">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline hover:text-[#09090B]">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      {/* RIGHT: Live White-Label Client Portal Preview (Edge-to-Edge Alabaster Surface) */}
      <div className="flex flex-col justify-between border-t border-[#E4E4E7] bg-[#FAFAFA] px-5 py-8 sm:px-8 lg:col-span-5 lg:h-dvh lg:border-l lg:border-t-0 lg:px-10 lg:py-6">
        <div className="hidden lg:flex items-center justify-end">
          <span className="rounded-full border border-[#E4E4E7] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#52525B]">
            Live White-Label Preview
          </span>
        </div>

        <div className="mx-auto my-auto w-full max-w-sm">
          <p className="mb-3 text-xs font-medium text-[#71717A] lg:hidden">
            Live portal preview
          </p>

          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-[0_12px_32px_rgba(9,9,11,0.06)]">
            <div className="flex items-center justify-between border-b border-[#E4E4E7] px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold text-white transition-colors"
                  style={{ backgroundColor: palette.accent }}
                >
                  {(workspaceName || "N").slice(0, 1).toUpperCase()}
                </span>
                <span className="truncate text-xs font-semibold text-[#09090B]">
                  {workspaceName || "Your Studio"}
                </span>
              </div>
              <span
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                style={{ backgroundColor: palette.accentSoft, color: palette.accent }}
              >
                Client Portal
              </span>
            </div>

            <div className="space-y-3.5 p-4">
              <p className="truncate font-mono text-[11px] text-[#71717A]">
                /login?workspace={workspaceSlug || "your-studio"}
              </p>

              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#09090B]">Brand Redesign · V2</span>
                  <span className="rounded-full border border-[#BAE6FD] bg-[#F0F9FF] px-2 py-0.5 text-[10px] font-medium text-[#0369A1]">
                    In Review
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 rounded-full bg-[#E4E4E7]">
                  <div
                    className="h-full w-3/4 rounded-full transition-colors"
                    style={{ backgroundColor: palette.accent }}
                  />
                </div>
              </div>

              <div
                className="flex h-9 items-center justify-center rounded-md text-xs font-medium text-white transition-colors"
                style={{ backgroundColor: palette.accent }}
              >
                Give the Nod (Approve &amp; Lock)
              </div>
            </div>
          </div>

          <ul className="mt-5 space-y-2 text-xs text-[#52525B]">
            {[
              "Isolated multi-tenant database scope from day one",
              "Custom bKash, Nagad, Bank & Stripe billing ready",
              "Immutable audit trail on every approval & upload",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: palette.accent }}
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[#E4E4E7] pt-4 text-[11px] text-[#71717A] lg:mt-0">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
            BetterAuth Secured
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Zero Client Passwords
          </span>
        </div>
      </div>
    </div>
  );
}
