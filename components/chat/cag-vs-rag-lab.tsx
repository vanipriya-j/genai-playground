"use client";

import { useEffect, useMemo, useState } from "react";
import { useLabContext } from "@/components/layout/lab-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, ClientApiError } from "@/lib/client/api";
import { formatUsd } from "@/lib/utils/money";
import type {
  ContextMetrics,
  DocumentRecord,
  QueryTrace,
  RetrievalResult,
} from "@/types";

interface CompareSide {
  response: string;
  model: string;
  promptTokenEstimate: number;
  completionTokenEstimate: number;
  latencyMs: number;
  promptConstructionLatencyMs?: number;
  contextTokenEstimate?: number;
  documentCount?: number;
  chunkCount?: number;
  citations: { sourceIndex: number; documentTitle: string; chunkIndex: number }[];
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
  metrics?: ContextMetrics | null;
  error?: string;
}

type PresetId =
  | "small-document"
  | "large-document"
  | "entire-kb"
  | "single-faq"
  | "multiple-policies";

const PRESETS: Array<{
  id: PresetId;
  label: string;
  query: string;
  hint: string;
}> = [
  {
    id: "small-document",
    label: "Small document",
    query: "Who approves a P1 production rollback?",
    hint: "Select the shortest active runbook/policy.",
  },
  {
    id: "large-document",
    label: "Large document",
    query: "Who approves a P1 production rollback?",
    hint: "Select the longest available document to observe prompt growth.",
  },
  {
    id: "entire-kb",
    label: "Entire knowledge base",
    query: "Who approves a P1 production rollback?",
    hint: "Inject every document on the CAG side.",
  },
  {
    id: "single-faq",
    label: "Single FAQ-style question",
    query: "How often should the Communications Lead post updates during a P1?",
    hint: "Answer lives in one paragraph — CAG still sends the whole doc.",
  },
  {
    id: "multiple-policies",
    label: "Multiple policies",
    query: "Summarise rollback approval and normal deployment hours.",
    hint: "Select several policy docs; compare RAG chunks vs full injection.",
  },
];

export function CagVsRagLab() {
  const { knowledgeBaseId, userId, setSelectedTrace } = useLabContext();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [query, setQuery] = useState(
    "Who approves a P1 production rollback?",
  );
  const [topK, setTopK] = useState(5);
  const [threshold, setThreshold] = useState(0.15);
  const [model, setModel] = useState("gpt-4o-mini");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rag, setRag] = useState<CompareSide | null>(null);
  const [cag, setCag] = useState<CompareSide | null>(null);
  const [activePreset, setActivePreset] = useState<PresetId | null>(null);

  useEffect(() => {
    if (!knowledgeBaseId) {
      setDocuments([]);
      setSelectedIds([]);
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const response = await apiFetch<{ documents: DocumentRecord[] }>(
          `/api/documents?knowledgeBaseId=${knowledgeBaseId}`,
        );
        if (controller.signal.aborted) return;
        setDocuments(response.documents);
        setSelectedIds((current) => {
          const valid = current.filter((id) =>
            response.documents.some((doc) => doc.id === id),
          );
          if (valid.length > 0) return valid;
          const preferred =
            response.documents.find((doc) =>
              doc.file_name.includes("p1-incident-runbook-v2"),
            ) ?? response.documents[0];
          return preferred ? [preferred.id] : [];
        });
      } catch {
        if (!controller.signal.aborted) {
          setDocuments([]);
        }
      }
    })();

    return () => controller.abort();
  }, [knowledgeBaseId]);

  const sortedBySize = useMemo(() => {
    return [...documents].sort(
      (a, b) =>
        (b.extracted_text?.length ?? 0) - (a.extracted_text?.length ?? 0),
    );
  }, [documents]);

  const loadTrace = async (traceId: string) => {
    const response = await apiFetch<{ trace: QueryTrace }>(
      `/api/traces/${traceId}`,
    );
    setSelectedTrace(response.trace);
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setQuery(preset.query);
    setError(null);

    if (documents.length === 0) return;

    if (presetId === "entire-kb") {
      setSelectedIds(documents.map((doc) => doc.id));
      return;
    }

    if (presetId === "large-document") {
      const largeDemo = documents.find((doc) =>
        doc.file_name.includes("large-context-demo"),
      );
      setSelectedIds(
        largeDemo
          ? [largeDemo.id]
          : sortedBySize[0]
            ? [sortedBySize[0].id]
            : [],
      );
      return;
    }

    if (presetId === "multiple-policies") {
      const policyDocs = documents.filter((doc) =>
        /policy|runbook|procedure|deployment|rollback/i.test(
          `${doc.title} ${doc.file_name}`,
        ),
      );
      const pick = (policyDocs.length >= 2 ? policyDocs : documents).slice(
        0,
        Math.min(5, documents.length),
      );
      setSelectedIds(pick.map((doc) => doc.id));
      return;
    }

    // small-document / single-faq → shortest doc (prefer runbook v2 if present)
    const preferred =
      documents.find((doc) => doc.file_name.includes("p1-incident-runbook-v2")) ??
      [...documents].sort(
        (a, b) =>
          (a.extracted_text?.length ?? 0) - (b.extracted_text?.length ?? 0),
      )[0];
    setSelectedIds(preferred ? [preferred.id] : []);
  };

  const toggleDocument = (id: string) => {
    setActivePreset(null);
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const selectAll = () => {
    setActivePreset("entire-kb");
    setSelectedIds(documents.map((doc) => doc.id));
  };

  const clearSelection = () => {
    setActivePreset(null);
    setSelectedIds([]);
  };

  const runCompare = async () => {
    if (!knowledgeBaseId) {
      setError("Create and select a knowledge base first");
      return;
    }
    if (selectedIds.length === 0) {
      setError("Select at least one document for CAG context injection");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await apiFetch<{
        rag: CompareSide;
        cag: CompareSide;
      }>("/api/cag-vs-rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          knowledgeBaseId,
          query,
          documentIds: selectedIds,
          userId: userId || null,
          model,
          labType: "cag-vs-rag",
          retrieval: {
            mode: "dense",
            topK,
            similarityThreshold: threshold,
            enforcePermissions: false,
          },
        }),
      });

      setRag(response.rag);
      setCag(response.cag);
      await loadTrace(response.cag.traceId);
    } catch (err) {
      setError(
        err instanceof ClientApiError ? err.message : "CAG vs RAG compare failed",
      );
    } finally {
      setBusy(false);
    }
  };

  const maxPromptTokens = Math.max(
    rag?.promptTokenEstimate ?? 0,
    cag?.promptTokenEstimate ?? 0,
    1,
  );

  return (
    <div className="space-y-4 animate-fade-up">
      <section className="space-y-2">
        <Badge>Lab 3</Badge>
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
          Context Engineering
        </h1>
        <p className="max-w-3xl text-sm text-[var(--muted)]">
          Same question, same model, same documents — only the path into the
          prompt changes. Compare retrieval-augmented generation with
          context-augmented generation (full document injection). This lab does
          not claim either approach is always better.
        </p>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <PipelineCard
          title="RAG path"
          steps={[
            "Question",
            "Embedding",
            "Retrieval",
            "Chunks",
            "Prompt",
            "LLM",
          ]}
        />
        <PipelineCard
          title="CAG path"
          steps={["Question", "Entire context", "Prompt", "LLM"]}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Experiment controls</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Teaching presets (populate controls only)</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  size="sm"
                  variant={activePreset === preset.id ? "default" : "secondary"}
                  onClick={() => applyPreset(preset.id)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            {activePreset ? (
              <p className="mt-2 text-xs text-[var(--muted)]">
                {PRESETS.find((item) => item.id === activePreset)?.hint}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="cag-query">User question</Label>
            <Textarea
              id="cag-query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="cag-topk">RAG Top K</Label>
              <Input
                id="cag-topk"
                type="number"
                min={1}
                max={10}
                value={topK}
                onChange={(event) => setTopK(Number(event.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="cag-threshold">RAG similarity threshold</Label>
              <Input
                id="cag-threshold"
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={threshold}
                onChange={(event) => setThreshold(Number(event.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="cag-model">Generation model</Label>
              <Input
                id="cag-model"
                value={model}
                onChange={(event) => setModel(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>CAG document selection</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={selectAll}>
                  Entire knowledge base
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={clearSelection}
                >
                  Clear
                </Button>
              </div>
            </div>
            {documents.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                No documents in this knowledge base yet. Ingest files on the
                Knowledge Bases page first.
              </p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border border-[var(--border)] p-3">
                {documents.map((doc) => {
                  const chars = doc.extracted_text?.length ?? 0;
                  const checked = selectedIds.includes(doc.id);
                  return (
                    <label
                      key={doc.id}
                      className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-1.5 hover:bg-[var(--panel-elevated)]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDocument(doc.id)}
                        className="mt-1"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">
                          {doc.title}
                        </span>
                        <span className="block text-xs text-[var(--muted)]">
                          {doc.file_name} · ~{Math.ceil(chars / 4)} tokens ·{" "}
                          {doc.status} · v{doc.version}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-[var(--muted)]">
              Selected {selectedIds.length} of {documents.length} documents for
              CAG injection. RAG still retrieves from the whole knowledge base.
            </p>
          </div>

          <Button
            disabled={busy || !query.trim() || selectedIds.length === 0}
            onClick={() => void runCompare()}
          >
            {busy ? "Running RAG and CAG…" : "Compare RAG vs CAG"}
          </Button>
          {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        </CardContent>
      </Card>

      {rag || cag ? (
        <Card>
          <CardHeader>
            <CardTitle>Prompt size visualisation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <PromptBar
              label="RAG prompt"
              tokens={rag?.promptTokenEstimate ?? 0}
              maxTokens={maxPromptTokens}
            />
            <PromptBar
              label="CAG prompt"
              tokens={cag?.promptTokenEstimate ?? 0}
              maxTokens={maxPromptTokens}
            />
            <p className="text-xs text-[var(--muted)]">
              Bars use actual constructed prompt token estimates from this run —
              not mocked sizes.
            </p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <ResultPanel
          title="Retrieval-Augmented Generation"
          side={rag}
          path="rag"
          emptyHint="Retrieved chunks enter the prompt. Run a compare to populate."
          onInspectTrace={rag ? () => void loadTrace(rag.traceId) : undefined}
        />
        <ResultPanel
          title="Context-Augmented Generation"
          side={cag}
          path="cag"
          emptyHint="Selected document text is injected in full. Run a compare to populate."
          onInspectTrace={cag ? () => void loadTrace(cag.traceId) : undefined}
        />
      </div>
    </div>
  );
}

function PipelineCard({ title, steps }: { title: string; steps: string[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {steps.map((step, index) => (
            <div key={step} className="flex items-center gap-2">
              <span className="rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] px-2 py-1">
                {step}
              </span>
              {index < steps.length - 1 ? (
                <span className="text-[var(--accent)]">↓</span>
              ) : null}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function PromptBar({
  label,
  tokens,
  maxTokens,
}: {
  label: string;
  tokens: number;
  maxTokens: number;
}) {
  const width = Math.max(4, Math.round((tokens / maxTokens) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="font-mono text-xs text-[var(--muted)]">
          {tokens} tokens
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--panel-elevated)]">
        <div
          className="h-full bg-[var(--accent)] transition-all"
          style={{ width: `${width}%` }}
          aria-label={`${label} ${tokens} tokens`}
        />
      </div>
    </div>
  );
}

function ResultPanel({
  title,
  side,
  path,
  emptyHint,
  onInspectTrace,
}: {
  title: string;
  side: CompareSide | null;
  path: "rag" | "cag";
  emptyHint: string;
  onInspectTrace?: () => void;
}) {
  const metrics = side?.metrics;
  const promptConstruction =
    side?.promptConstructionLatencyMs ??
    metrics?.promptConstructionLatencyMs ??
    0;
  const retrievalLatency = side?.retrieval?.latencyMs ?? 0;
  const generationLatency = side?.latencyMs ?? 0;
  const totalLatency =
    path === "rag"
      ? retrievalLatency + promptConstruction + generationLatency
      : promptConstruction + generationLatency;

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
              <div>
                Context size ≈{" "}
                {side.contextTokenEstimate ?? metrics?.contextTokenEstimate ?? 0}{" "}
                tokens
              </div>
              <div>
                Prompt size ≈ {side.prompt.tokenEstimate} tokens
              </div>
              <div>Documents {side.documentCount ?? metrics?.documentCount ?? 0}</div>
              <div>
                Chunks{" "}
                {path === "rag"
                  ? (side.chunkCount ?? side.retrieval?.finalResults.length ?? 0)
                  : 0}{" "}
                {path === "cag" ? "(full docs, not chunks)" : ""}
              </div>
              <div>Prompt construction {promptConstruction} ms</div>
              {path === "rag" ? (
                <div>Retrieval {retrievalLatency} ms</div>
              ) : (
                <div>No retrieval</div>
              )}
              <div>Generation {generationLatency} ms</div>
              <div>Total {totalLatency} ms</div>
              {metrics ? (
                <>
                  <div>Input cost {formatUsd(metrics.inputCostUsd)}</div>
                  <div>Output cost {formatUsd(metrics.outputCostUsd)}</div>
                  <div>Total cost {formatUsd(metrics.estimatedCostUsd)}</div>
                  <div>
                    Pricing {metrics.inputPer1M}/{metrics.outputPer1M} per 1M
                  </div>
                </>
              ) : null}
              {side.groundingStatus ? (
                <div>Grounding: {side.groundingStatus}</div>
              ) : null}
            </div>

            {path === "rag" ? (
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
            ) : (
              <div className="space-y-1 text-xs text-[var(--muted)]">
                <div className="font-semibold uppercase tracking-[0.08em]">
                  Injected documents
                </div>
                {(metrics?.documentTitles ?? []).map((title) => (
                  <div key={title}>{title}</div>
                ))}
              </div>
            )}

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
