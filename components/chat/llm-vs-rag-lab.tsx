"use client";

import { useState } from "react";
import { useLabContext } from "@/components/layout/lab-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, ClientApiError } from "@/lib/client/api";
import type { Citation, QueryTrace, RetrievalResult } from "@/types";

interface CompareSide {
  response: string;
  model: string;
  promptTokenEstimate: number;
  completionTokenEstimate: number;
  latencyMs: number;
  citations: Citation[];
  prompt: {
    system: string;
    evidence: string;
    user: string;
    fullPrompt: string;
    tokenEstimate: number;
  };
  traceId: string;
  retrieval?: {
    latencyMs: number;
    finalResults: RetrievalResult[];
  };
  groundingStatus?: string;
  error?: string;
}

export function LlmVsRagLab() {
  const {
    knowledgeBaseId,
    userId,
    setSelectedTrace,
  } = useLabContext();
  const [query, setQuery] = useState(
    "Who approves a P1 production rollback?",
  );
  const [topK, setTopK] = useState(5);
  const [threshold, setThreshold] = useState(0.15);
  const [model, setModel] = useState("gpt-4o-mini");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vanilla, setVanilla] = useState<CompareSide | null>(null);
  const [rag, setRag] = useState<CompareSide | null>(null);

  const loadTrace = async (traceId: string) => {
    const response = await apiFetch<{ trace: QueryTrace }>(
      `/api/traces/${traceId}`,
    );
    setSelectedTrace(response.trace);
  };

  const runCompare = async () => {
    if (!knowledgeBaseId) {
      setError("Create and select a knowledge base first");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await apiFetch<{
        vanilla: CompareSide;
        rag: CompareSide;
      }>("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          knowledgeBaseId,
          query,
          userId: userId || null,
          model,
          labType: "llm-vs-rag",
          retrieval: {
            mode: "dense",
            topK,
            similarityThreshold: threshold,
            enforcePermissions: false,
          },
        }),
      });

      setVanilla(response.vanilla);
      setRag(response.rag);
      await loadTrace(response.rag.traceId);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Compare failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-up">
      <section className="space-y-2">
        <Badge>Lab 1</Badge>
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
          Vanilla LLM vs RAG
        </h1>
        <p className="max-w-3xl text-sm text-[var(--muted)]">
          Run two independent generations: one with no retrieved evidence, and
          one with dense retrieval + citations. Answers are produced by real
          model calls (or the configured mock provider in local/test mode).
        </p>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Experiment controls</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label htmlFor="query">User question</Label>
            <Textarea
              id="query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="topk">Top K</Label>
              <Input
                id="topk"
                type="number"
                min={1}
                max={10}
                value={topK}
                onChange={(event) => setTopK(Number(event.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="threshold">Similarity threshold</Label>
              <Input
                id="threshold"
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={threshold}
                onChange={(event) => setThreshold(Number(event.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="model">Generation model</Label>
              <Input
                id="model"
                value={model}
                onChange={(event) => setModel(event.target.value)}
              />
            </div>
          </div>
          <Button disabled={busy || !query.trim()} onClick={() => void runCompare()}>
            {busy ? "Running both generations…" : "Compare LLM vs RAG"}
          </Button>
          {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <ResultPanel
          title="Without retrieval"
          side={vanilla}
          emptyHint="No source evidence. Model answers from parameters only."
          onInspectTrace={
            vanilla ? () => void loadTrace(vanilla.traceId) : undefined
          }
        />
        <ResultPanel
          title="With retrieval (RAG)"
          side={rag}
          showRetrieval
          emptyHint="Retrieved chunks, scores, and citations appear here."
          onInspectTrace={rag ? () => void loadTrace(rag.traceId) : undefined}
        />
      </div>
    </div>
  );
}

function ResultPanel({
  title,
  side,
  showRetrieval = false,
  emptyHint,
  onInspectTrace,
}: {
  title: string;
  side: CompareSide | null;
  showRetrieval?: boolean;
  emptyHint: string;
  onInspectTrace?: () => void;
}) {
  return (
    <Card className="min-h-[28rem]">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>{title}</CardTitle>
        {side ? <Badge>{side.model}</Badge> : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {!side ? (
          <p className="text-sm text-[var(--muted)]">{emptyHint}</p>
        ) : (
          <>
            <div className="rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] p-3 text-sm whitespace-pre-wrap">
              {side.error ? `Error: ${side.error}` : side.response}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-[var(--muted)]">
              <div>Prompt tokens ≈ {side.promptTokenEstimate}</div>
              <div>Completion tokens ≈ {side.completionTokenEstimate}</div>
              <div>Generation latency {side.latencyMs} ms</div>
              {showRetrieval ? (
                <div>
                  Retrieval latency {side.retrieval?.latencyMs ?? 0} ms
                </div>
              ) : (
                <div>No source evidence</div>
              )}
              {showRetrieval ? (
                <div>
                  Total latency{" "}
                  {(side.retrieval?.latencyMs ?? 0) + side.latencyMs} ms
                </div>
              ) : null}
              {side.groundingStatus ? (
                <div>Grounding: {side.groundingStatus}</div>
              ) : null}
            </div>

            {showRetrieval ? (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                  Retrieved chunks
                </div>
                {(side.retrieval?.finalResults ?? []).length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">
                    No chunks passed retrieval filters.
                  </p>
                ) : (
                  side.retrieval?.finalResults.map((chunk) => (
                    <div
                      key={chunk.chunkId}
                      className="rounded-md border border-[var(--border)] p-3 text-sm"
                    >
                      <div className="mb-1 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
                        <span>Rank {chunk.rank}</span>
                        <span>
                          Similarity{" "}
                          {chunk.similarityScore?.toFixed(3) ?? "n/a"}
                        </span>
                        <span>{chunk.documentTitle}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{chunk.content}</p>
                    </div>
                  ))
                )}
              </div>
            ) : null}

            {showRetrieval && side.citations.length > 0 ? (
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                  Citations
                </div>
                {side.citations.map((citation) => (
                  <div key={citation.chunkId} className="text-xs text-[var(--muted)]">
                    [Source {citation.sourceIndex}] {citation.documentTitle} ·
                    chunk {citation.chunkIndex}
                  </div>
                ))}
              </div>
            ) : null}

            <details className="rounded-md border border-[var(--border)]">
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                View exact prompt
              </summary>
              <pre className="overflow-x-auto border-t border-[var(--border)] p-3 text-xs text-[var(--muted)]">
                {side.prompt.fullPrompt}
              </pre>
            </details>

            {onInspectTrace ? (
              <Button size="sm" variant="secondary" onClick={onInspectTrace}>
                Inspect trace
              </Button>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
