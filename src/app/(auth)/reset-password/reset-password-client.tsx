"use client";

import * as React from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordClient({
  token,
  urlError,
}: {
  token: string;
  urlError?: string;
}) {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(
    urlError ? "This reset link is invalid or has expired. Please request a new one." : null
  );
  const [done, setDone] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Missing password reset token. Please request a new reset link.");
      return;
    }
    if (password.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (res.error) {
        setError(res.error.message || "Could not reset password. The link may have expired.");
      } else {
        setDone(true);
        setTimeout(() => {
          router.push("/login");
        }, 1800);
      }
    } catch {
      setError("Network error updating password.");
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
        <Link href="/login" className="text-xs font-medium text-[#71717A] hover:text-[#09090B]">
          Sign in
        </Link>
      </div>

      <div className="mx-auto my-auto w-full max-w-md py-12">
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-7 sm:p-9">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#09090B]">
            Choose a new password
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
            Pick a strong password of at least 8 characters to secure your Nodly account.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]">
              {error}
            </div>
          )}

          {done ? (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs font-medium text-[#047857]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Password updated! Redirecting you to sign in...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="rp-pass"
                  className="mb-1.5 block text-xs font-medium text-[#09090B]"
                >
                  New password
                </label>
                <input
                  id="rp-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] focus:border-[var(--brand-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rp-confirm"
                  className="mb-1.5 block text-xs font-medium text-[#09090B]"
                >
                  Confirm new password
                </label>
                <input
                  id="rp-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] focus:border-[var(--brand-accent)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !token}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 text-sm font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
              >
                {loading ? "Updating password..." : "Update Password"}
                <ArrowRight className="h-4 w-4" />
              </button>

              {!token && (
                <p className="text-center text-xs text-[#71717A]">
                  <Link href="/forgot-password" className="font-medium text-[#09090B] underline">
                    Request a fresh reset link →
                  </Link>
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
