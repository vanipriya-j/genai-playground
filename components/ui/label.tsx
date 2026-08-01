import * as React from "react";
import { cn } from "@/lib/utils/cn";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "text-xs font-medium uppercase tracking-[0.08em] text-[var(--muted)]",
        className,
      )}
      {...props}
    />
  );
}
