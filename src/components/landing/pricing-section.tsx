"use client";

import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TIERS = [
  {
    name: "Solo",
    usd: "$19",
    bdt: "৳1,900",
    desc: "For independent designers & web freelancers.",
    features: [
      "1 agency seat",
      "Up to 3 active projects",
      "Up to 5 client portals",
      "Visual annotator & V1/V2 compare",
      "Stripe + bKash/Nagad billing",
    ],
    featured: false,
  },
  {
    name: "Team",
    usd: "$49",
    bdt: "৳4,900",
    desc: "For growing boutique studios shipping weekly.",
    features: [
      "Up to 5 agency seats",
      "Up to 15 active projects",
      "Up to 25 client portals",
      "Internal vs. client comment isolation",
      "Retainer hours tracker & 3-channel alerts",
    ],
    featured: true,
  },
  {
    name: "Agency",
    usd: "$99",
    bdt: "৳9,900",
    desc: "Full white-label OS for established agencies.",
    features: [
      "Unlimited agency seats",
      "Unlimited projects & clients",
      "Custom portal domain support",
      "Full white-label branding & login",
      "Immutable compliance audit logs",
    ],
    featured: false,
  },
];

export function PricingSection() {
  const [currency, setCurrency] = React.useState<"USD" | "BDT">("USD");

  return (
    <section id="pricing" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B] sm:text-3xl">
            Simple tiers that scale with your studio.
          </h2>
          <p className="mt-2.5 text-sm text-[#52525B]">
            Every plan includes unlimited visual pins, automated PDF receipts, and Stripe +
            bKash/Nagad hybrid billing.
          </p>
        </div>

        {/* Clean Global / Bangladesh Currency Toggle */}
        <div
          className="inline-flex rounded-lg border border-[#E4E4E7] bg-white p-1 text-xs font-medium"
          role="group"
          aria-label="Display pricing currency"
        >
          <button
            type="button"
            onClick={() => setCurrency("USD")}
            aria-pressed={currency === "USD"}
            className={cn(
              "rounded-md px-3 py-1.5 transition-colors cursor-pointer",
              currency === "USD"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            )}
          >
            USD ($)
          </button>
          <button
            type="button"
            onClick={() => setCurrency("BDT")}
            aria-pressed={currency === "BDT"}
            className={cn(
              "rounded-md px-3 py-1.5 transition-colors cursor-pointer",
              currency === "BDT"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            )}
          >
            BDT (৳)
          </button>
        </div>
      </div>

      <div className="mt-10 grid divide-y divide-[#E4E4E7] overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={
              tier.featured
                ? "flex flex-col justify-between bg-[#FAFAFA]/70 p-7"
                : "flex flex-col justify-between p-7"
            }
          >
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#09090B]">{tier.name}</h3>
                {tier.featured && (
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: "var(--brand-accent-soft)",
                      color: "var(--brand-accent)",
                    }}
                  >
                    Most Popular
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-3xl font-semibold tracking-tight text-[#09090B] tabular-nums">
                  {currency === "USD" ? tier.usd : tier.bdt}
                </span>
                <span className="text-xs text-[#71717A]">/ month</span>
              </div>
              <p className="mt-2 text-xs text-[#52525B]">{tier.desc}</p>

              <ul className="mt-6 space-y-2.5 text-xs text-[#52525B]">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: "var(--brand-accent)" }}
                      aria-hidden="true"
                    />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={`/signup?plan=${tier.name.toUpperCase()}`}
              className={
                tier.featured
                  ? "mt-8 inline-flex h-10 w-full items-center justify-center rounded-lg text-xs font-medium text-white transition hover:opacity-90"
                  : "mt-8 inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
              }
              style={tier.featured ? { backgroundColor: "var(--brand-accent)" } : undefined}
            >
              Start with {tier.name}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
