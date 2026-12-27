"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";

export function ForgotPasswordClient() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{
    message: string;
    devResetLink?: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not process password reset.");
      } else {
        setResult({
          message:
            data.message ||
            "If an account exists for that email, a password reset link has been sent.",
          devResetLink: data.devResetLink,
        });
      }
    } catch {
      setError("Network error requesting password reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/" className="flex items-center">
          <img src="/assets/logo-web.png" alt="Nodly" className="h-6 w-auto" />
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#71717A] hover:text-[#09090B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Sign in
        </Link>
      </div>

      <div className="mx-auto my-auto w-full max-w-md py-12">
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-7 sm:p-9">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#09090B]">
            Reset your password
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
            Enter the email tied to your Nodly account and we&apos;ll send a secure reset link.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]">
              {error}
            </div>
          )}

          {result ? (
            <div className="mt-5 space-y-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs text-[#047857]">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="font-medium leading-relaxed">{result.message}</p>
              </div>
              {result.devResetLink && (
                <a
                  href={result.devResetLink}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-3 py-1.5 font-medium text-white hover:bg-[#065F46]"
                >
                  Open Dev Reset Link
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="fp-email"
                  className="mb-1.5 block text-xs font-medium text-[#09090B]"
                >
                  Email address
                </label>
                <input
                  id="fp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@studiokotha.com"
                  className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[var(--brand-accent)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 text-sm font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
              >
                {loading ? "Sending link..." : "Send Reset Link"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
