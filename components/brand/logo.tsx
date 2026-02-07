import * as React from "react";
import { cn } from "@/components/ui/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      className={cn("h-6 w-6", className)}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M16 2.75c7.32 0 13.25 5.93 13.25 13.25S23.32 29.25 16 29.25 2.75 23.32 2.75 16 8.68 2.75 16 2.75Z"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.55"
      />
      <path
        d="M9.35 22.6 22.6 9.35"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M13.05 9.7c2.27-1.1 4.71-.92 6.8.2-1.13 2.08-1.34 4.53-.2 6.8-2.18 1.15-4.63.93-6.8-.2 1.12-2.1 1.33-4.54.2-6.8Z"
        fill="currentColor"
        opacity="0.9"
      />
    </svg>
  );
}

export function LogoType({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-[var(--font-display)] tracking-tight text-[var(--ink)]",
        className,
      )}
    >
      Figment
    </span>
  );
}

