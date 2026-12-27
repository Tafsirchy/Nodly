"use client";

import type { CSSProperties } from "react";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { DemoPersona } from "@/lib/demo";

interface LoginClientProps {
  demoMode: boolean;
  demoPersonas: DemoPersona[];
  nextUrl?: string;
  initialEmail?: string;
  brandedWorkspace?: {
    name: string;
    slug: string;
    logoUrl: string | null;
    brandColor: string;
    palette: { accent: string; accentHover: string; accentSoft: string };
  } | null;
}

export function LoginClient({
  demoMode,
  demoPersonas,
  nextUrl,
  initialEmail,
  brandedWorkspace,
}: LoginClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"magic" | "credentials">("magic");
  const [email, setEmail] = useState(initialEmail ?? "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [magicSuccess, setMagicSuccess] = useState<{
    message: string;
    devMagicLink?: string;
  } | null>(null);

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMagicSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send magic link.");
      } else {
        setMagicSuccess({
          message:
            data.message ||
            "Magic sign-in link sent! Check your inbox (or server console in local mode).",
          devMagicLink: data.devMagicLink,
        });
      }
    } catch {
      setError("Network error while sending magic link.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCredentials(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (res.error) {
        setError(res.error.message || "Invalid email or password.");
      } else {
        window.location.assign(nextUrl || "/dashboard");
      }
    } catch {
      setError("Could not sign in with credentials.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoSwitch(persona: DemoPersona) {
    setError(null);
    setSwitchingEmail(persona.email);
    try {
      const res = await fetch("/api/v1/auth/demo-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: persona.email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not switch demo persona.");
      } else {
        window.location.assign(data.redirectTo || persona.redirectTo);
      }
    } catch {
      setError("Network error switching demo role.");
    } finally {
      setSwitchingEmail(null);
    }
  }

  const brandVars = brandedWorkspace
    ? ({
        "--brand-accent": brandedWorkspace.palette.accent,
        "--brand-accent-hover": brandedWorkspace.palette.accentHover,
        "--brand-accent-soft": brandedWorkspace.palette.accentSoft,
      } as CSSProperties)
    : undefined;

  return (
    <div style={brandVars} className="flex min-h-screen flex-col bg-[#FAFAFA] px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          {brandedWorkspace ? (
            <>
              {brandedWorkspace.logoUrl ? (
                <img
                  src={brandedWorkspace.logoUrl}
                  alt={brandedWorkspace.name}
                  className="h-7 w-7 rounded-md border border-[#E4E4E7] object-cover"
                />
              ) : (
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold text-white"
                  style={{ backgroundColor: "var(--brand-accent)" }}
                >
                  {brandedWorkspace.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="text-sm font-semibold tracking-tight text-[#09090B]">
                {brandedWorkspace.name}
              </span>
            </>
          ) : (
            <img src="/assets/logo-web.png" alt="Nodly" className="h-6 w-auto" />
          )}
        </Link>
        <Link
          href="/"
          className="text-xs font-medium text-[#71717A] transition hover:text-[#09090B]"
        >
          ← Overview
        </Link>
      </div>

      {/* Centered Serene Auth Surface (Hick's Law — clean, zero card overload) */}
      <div className="mx-auto my-auto w-full max-w-4xl py-10">
        <div
          className={
            demoMode
              ? "grid overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white md:grid-cols-12"
              : "mx-auto max-w-md rounded-2xl border border-[#E4E4E7] bg-white"
          }
        >
          {/* Left: Real BetterAuth Sign-In */}
          <div className={demoMode ? "p-7 sm:p-9 md:col-span-6" : "p-7 sm:p-9"}>
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#09090B]">
              {brandedWorkspace
                ? `Sign in to ${brandedWorkspace.name}`
                : "Sign in to Nodly"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
              {brandedWorkspace
                ? "Enter your email for a passwordless client portal sign-in link."
                : "Passwordless magic links for clients, or email & password for agency teams."}
            </p>

            {/* Underline mode toggle */}
            <div className="mt-6 flex gap-5 border-b border-[#E4E4E7] text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setTab("magic");
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 transition cursor-pointer ${
                  tab === "magic"
                    ? "border-[#18181B] text-[#09090B]"
                    : "border-transparent text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Magic Link
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("credentials");
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 transition cursor-pointer ${
                  tab === "credentials"
                    ? "border-[#18181B] text-[#09090B]"
                    : "border-transparent text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Password
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]">
                {error}
              </div>
            )}

            {magicSuccess && (
              <div className="mt-4 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs text-[#047857]">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-2">
                    <p className="font-medium">{magicSuccess.message}</p>
                    {magicSuccess.devMagicLink && (
                      <a
                        href={magicSuccess.devMagicLink}
                        className="inline-flex items-center gap-1 rounded-md bg-[#047857] px-2.5 py-1 font-medium text-white hover:bg-[#065F46]"
                      >
                        Open Magic Link
                        <ArrowRight className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "magic" ? (
              <form onSubmit={handleMagicLink} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="magic-email"
                    className="mb-1.5 block text-xs font-medium text-[#09090B]"
                  >
                    Email address
                  </label>
                  <input
                    id="magic-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tariq@aranya.co"
                    className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-accent-soft)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 text-sm font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? "Sending..." : "Continue with Magic Link"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleCredentials} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="cred-email"
                    className="mb-1.5 block text-xs font-medium text-[#09090B]"
                  >
                    Email address
                  </label>
                  <input
                    id="cred-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@studiokotha.com"
                    className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-accent-soft)]"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="cred-password"
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Password
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-[11px] font-medium text-[#52525B] transition hover:text-[#09090B] hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <input
                    id="cred-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-accent-soft)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 text-sm font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? "Signing in..." : "Sign in"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {!brandedWorkspace && (
              <p className="mt-6 border-t border-[#F4F4F5] pt-4 text-center text-xs text-[#71717A]">
                New agency?{" "}
                <Link
                  href="/signup"
                  className="font-medium text-[#09090B] underline-offset-4 hover:underline"
                >
                  Create a free workspace →
                </Link>
              </p>
            )}
          </div>

          {/* Right: Clean Single-Row Demo Persona Selector (Zero clutter!) */}
          {demoMode && (
            <div className="border-t border-[#E4E4E7] bg-[#FAFAFA] p-7 sm:p-9 md:col-span-6 md:border-l md:border-t-0">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Instant Sandbox Access
                </h2>
                <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-medium text-[#047857]">
                  DEMO
                </span>
              </div>
              <p className="mt-1 text-xs text-[#52525B]">
                Choose a role to enter a live BetterAuth session on Studio Kotha.
              </p>

              <div className="mt-5 divide-y divide-[#E4E4E7] overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
                {demoPersonas.map((persona) => {
                  const isBusy = switchingEmail === persona.email;
                  return (
                    <button
                      key={persona.email}
                      type="button"
                      disabled={switchingEmail !== null}
                      onClick={() => handleDemoSwitch(persona)}
                      className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAFAFA] disabled:opacity-60 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#09090B]">
                            {persona.title}
                          </span>
                          <span className="text-[11px] text-[#71717A]">{persona.name}</span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[#71717A]">
                          {persona.description}
                        </p>
                      </div>
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#52525B]" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA] transition group-hover:translate-x-0.5 group-hover:text-[var(--brand-accent)]" />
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
