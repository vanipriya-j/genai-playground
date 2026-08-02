"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLabContext } from "@/components/layout/lab-context";
import { apiFetch } from "@/lib/client/api";
import type { RetrievalResultRecord } from "@/types";

export function TracePanel() {
  const { selectedTrace } = useLabContext();
  const [copied, setCopied] = useState(false);
  const [retrievalResults, setRetrievalResults] = useState<
    RetrievalResultRecord[]
  >([]);

  useEffect(() => {
    if (!selectedTrace) {
      setRetrievalResults([]);
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const response = await apiFetch<{
          retrievalResults: RetrievalResultRecord[];
        }>(`/api/traces/${selectedTrace.id}`);
        if (!controller.signal.aborted) {
          setRetrievalResults(response.retrievalResults ?? []);
        }
      } catch {
        if (!controller.signal.aborted) {
          setRetrievalResults([]);
        }
      }
    })();

    return () => controller.abort();
  }, [selectedTrace]);

  const sections = useMemo(() => {
    if (!selectedTrace) return null;
    const rejected = retrievalResults.filter(
      (row) => !row.passed_permission_filter,
    ).length;
    return [
      {
        title: "Request",
        body: {
          query: selectedTrace.query,
          lab: selectedTrace.lab_type,
          userId: selectedTrace.user_id,
          knowledgeBaseId: selectedTrace.knowledge_base_id,
          timestamp: selectedTrace.created_at,
        },
      },
      {
        title: "Retrieval configuration",
        body: selectedTrace.retrieval_config,
      },
      {
        title: "Retrieval execution",
        body: {
          retrievedChunkCount: selectedTrace.retrieved_chunk_count,
          retrievalLatencyMs: selectedTrace.retrieval_latency_ms,
          storedResultRows: retrievalResults.length,
          rejectedOrFilteredRows: rejected,
        },
      },
      {
        title: "Retrieval scoreboard",
        body: retrievalResults.map((row) => ({
          rank: row.rank,
          chunkId: row.chunk_id,
          similarity: row.similarity_score,
          keyword: row.keyword_score,
          combined: row.combined_score,
          passed: row.passed_permission_filter,
          filterReason: row.filter_reason,
        })),
      },
      {
        title: "Prompt",
        body: {
          system: selectedTrace.system_prompt,
          evidence: selectedTrace.evidence_prompt,
          user: selectedTrace.user_prompt,
          promptTokenEstimate: selectedTrace.prompt_token_estimate,
        },
      },
      {
        title: "Generation",
        body: {
          model: selectedTrace.model,
          response: selectedTrace.response,
          completionTokenEstimate: selectedTrace.completion_token_estimate,
          generationLatencyMs: selectedTrace.generation_latency_ms,
          error: selectedTrace.error,
        },
      },
      {
        title: "Result",
        body: {
          citations: selectedTrace.citations,
          totalLatencyMs: selectedTrace.total_latency_ms,
          groundingStatus: selectedTrace.grounding_status,
          traceId: selectedTrace.id,
        },
      },
    ];
  }, [selectedTrace, retrievalResults]);

  const copyTraceId = async () => {
    if (!selectedTrace) return;
    await navigator.clipboard.writeText(selectedTrace.id);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <aside className="flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--sidebar)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
            Observability
          </div>
          <div className="font-medium">Query Trace</div>
        </div>
        {selectedTrace ? <Badge>{selectedTrace.mode}</Badge> : null}
      </div>

      {!selectedTrace ? (
        <div className="p-4 text-sm text-[var(--muted)]">
          Run an experiment to inspect request, retrieval, prompt construction,
          generation latency, and citations.
        </div>
      ) : (
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 py-2">
            <code className="truncate text-xs">{selectedTrace.id}</code>
            <Button size="sm" variant="secondary" onClick={() => void copyTraceId()}>
              {copied ? "Copied" : "Copy ID"}
            </Button>
          </div>

          {sections?.map((section) => (
            <details
              key={section.title}
              open={
                section.title === "Result" ||
                section.title === "Request" ||
                (selectedTrace?.lab_type === "retrieval" &&
                  (section.title === "Retrieval scoreboard" ||
                    section.title === "Retrieval configuration"))
              }
              className="rounded-md border border-[var(--border)] bg-[var(--panel)]"
            >
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                {section.title}
              </summary>
              <pre className="overflow-x-auto border-t border-[var(--border)] px-3 py-2 text-xs leading-relaxed text-[var(--muted)]">
                {JSON.stringify(section.body, null, 2)}
              </pre>
            </details>
          ))}
        </div>
      )}
    </aside>
  );
}
