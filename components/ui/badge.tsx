import { cn } from "@/lib/utils/cn";

export function Badge({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] px-2 py-0.5 text-xs font-medium text-[var(--foreground)]",
        className,
      )}
      {...props}
    />
  );
}
