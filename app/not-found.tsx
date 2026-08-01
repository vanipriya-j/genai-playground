import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col justify-center space-y-4 animate-fade-up">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
        404
      </p>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
        Page not found
      </h1>
      <p className="text-sm text-[var(--muted)]">
        This route does not exist in GenAI Systems Lab. If you expected the
        deployed app and instead saw Vercel&apos;s platform{" "}
        <code>404: NOT_FOUND</code> page, open the Production deployment URL
        from the Vercel dashboard Domains tab.
      </p>
      <Link
        href="/"
        className="inline-flex w-fit items-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-foreground)]"
      >
        Back to overview
      </Link>
    </div>
  );
}
