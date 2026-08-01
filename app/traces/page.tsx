"use client";

import { startTransition, useEffect, useState } from "react";
import { useLabContext } from "@/components/layout/lab-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/client/api";
import type { QueryTrace } from "@/types";

export default function TracesPage() {
  const { setSelectedTrace } = useLabContext();
  const [traces, setTraces] = useState<QueryTrace[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await apiFetch<{ traces: QueryTrace[] }>("/api/traces");
        if (controller.signal.aborted) return;
        startTransition(() => {
          setTraces(response.traces);
          setError(null);
        });
      } catch {
        if (!controller.signal.aborted) {
          startTransition(() => setError("Failed to load traces"));
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [reloadToken]);

  return (
    <div className="mx-auto max-w-5xl space-y-4 animate-fade-up">
      <section className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <Badge>Observability</Badge>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
            Query Traces
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Inspect past experiments, prompts, latencies, and grounding status.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => setReloadToken((token) => token + 1)}
        >
          Refresh
        </Button>
      </section>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <Card>
        <CardHeader>
          <CardTitle>Recent traces</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {traces.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No traces yet. Run Lab 1 to create some.
            </p>
          ) : (
            traces.map((trace) => (
              <button
                key={trace.id}
                type="button"
                onClick={() => setSelectedTrace(trace)}
                className="flex w-full flex-col gap-1 rounded-md border border-[var(--border)] px-3 py-2 text-left transition hover:bg-[var(--panel-elevated)]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{trace.lab_type}</span>
                  <Badge>{trace.mode}</Badge>
                  <Badge>{trace.grounding_status ?? "n/a"}</Badge>
                </div>
                <div className="text-sm">{trace.query}</div>
                <div className="text-xs text-[var(--muted)]">
                  {trace.id} · {trace.total_latency_ms} ms ·{" "}
                  {new Date(trace.created_at).toLocaleString()}
                </div>
              </button>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
