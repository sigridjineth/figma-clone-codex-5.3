import * as React from "react";
import { cn } from "@/components/ui/cn";

type ButtonVariant = "solid" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export function Button({
  className,
  variant = "solid",
  size = "md",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full select-none",
        "transition-[transform,background,box-shadow,border-color,color] duration-150 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]",
        "disabled:opacity-50 disabled:pointer-events-none",
        size === "sm" && "h-9 px-4 text-sm",
        size === "md" && "h-11 px-5 text-sm",
        size === "lg" && "h-12 px-6 text-base",
        variant === "solid" &&
          "bg-[var(--ink)] text-[var(--bg)] shadow-[0_14px_30px_rgba(20,16,10,0.18)] hover:shadow-[0_18px_38px_rgba(20,16,10,0.22)] hover:-translate-y-px active:translate-y-0",
        variant === "outline" &&
          "border border-[var(--border)] bg-[color:rgba(255,255,255,0.35)] text-[var(--ink)] hover:bg-[color:rgba(255,255,255,0.6)]",
        variant === "ghost" &&
          "text-[var(--ink)] hover:bg-[color:rgba(20,16,10,0.06)]",
        variant === "danger" &&
          "bg-[var(--accent-2)] text-white shadow-[0_14px_30px_rgba(226,76,47,0.22)] hover:-translate-y-px active:translate-y-0",
        className,
      )}
      {...props}
    />
  );
}

