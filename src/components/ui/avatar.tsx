"use client";

import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn, getInitials } from "@/lib/utils";

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  tone?: "neutral" | "accent" | "ink";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
};

const TONE_CLASSES: Record<NonNullable<AvatarProps["tone"]>, string> = {
  neutral: "bg-[#F4F4F5] text-[#18181B] border-[#E4E4E7]",
  accent:
    "bg-[var(--brand-accent-soft)] text-[var(--brand-accent)] border-[var(--brand-accent)]/25",
  ink: "bg-[#18181B] text-white border-[#18181B]",
};

export function Avatar({
  name,
  src,
  size = "md",
  tone = "neutral",
  className,
}: AvatarProps) {
  const initials = getInitials(name || "?");

  return (
    <AvatarPrimitive.Root
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border font-medium select-none",
        SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        className
      )}
    >
      {src ? (
        <AvatarPrimitive.Image
          src={src}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : null}
      <AvatarPrimitive.Fallback
        delayMs={src ? 200 : 0}
        className="flex h-full w-full items-center justify-center font-medium tracking-tight"
      >
        {initials}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
