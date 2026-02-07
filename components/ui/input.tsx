import * as React from "react";
import { cn } from "@/components/ui/cn";

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-2xl px-4 text-sm",
        "bg-[color:rgba(255,255,255,0.55)] border border-[var(--border)]",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]",
        "placeholder:text-[color:rgba(21,19,15,0.45)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]",
        className,
      )}
      {...props}
    />
  );
}

