import * as React from "react";
import { cn } from "@/components/ui/cn";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-[var(--border)]",
        "bg-[var(--panel)] backdrop-blur-sm",
        "shadow-[0_18px_50px_rgba(20,16,10,0.10)]",
        className,
      )}
      {...props}
    />
  );
}

