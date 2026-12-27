"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 select-none cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]/35 focus-visible:ring-offset-1 focus-visible:ring-offset-white active:scale-[0.99]",
  {
    variants: {
      variant: {
        ink: "bg-[#18181B] text-white border border-[#18181B] hover:bg-[#27272A] hover:border-[#27272A] shadow-[0_1px_2px_rgba(9,9,11,0.08)]",
        accent:
          "bg-[var(--brand-accent)] text-white border border-transparent hover:bg-[var(--brand-accent-hover)] shadow-[0_1px_2px_rgba(9,9,11,0.08)]",
        secondary:
          "bg-[#F4F4F5] text-[#18181B] border border-[#E4E4E7] hover:bg-[#E4E4E7]/80 hover:border-[#D4D4D8]",
        outline:
          "bg-white text-[#18181B] border border-[#E4E4E7] hover:bg-[#FAFAFA] hover:border-[#D4D4D8]",
        ghost:
          "bg-transparent text-[#52525B] border border-transparent hover:bg-[#F4F4F5] hover:text-[#18181B]",
        danger:
          "bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] hover:bg-[#FFE4E6] hover:border-[#FDA4AF]",
      },
      size: {
        sm: "h-8 px-3 text-xs rounded-md",
        md: "h-9 px-4 text-sm",
        lg: "h-11 px-5 text-sm",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "ink",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    if (asChild) {
      return (
        <Comp
          ref={ref}
          className={cn(buttonVariants({ variant, size, className }))}
          {...props}
        >
          {children}
        </Comp>
      );
    }

    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={disabled || loading}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </Comp>
    );
  }
);
Button.displayName = "Button";
