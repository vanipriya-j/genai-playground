"use client";

import { useMemo, useState } from "react";
import { useLabContext } from "@/components/layout/lab-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, ClientApiError } from "@/lib/client/api";
import type {
  Classification,
  DocumentStatus,
  QueryTrace,
  RetrievalMode,
  RetrievalResult,
} from "@/types";

interface RetrieveResponse {
  traceId: string;
  latencyMs: number;
  stats: {
    candidateCount: number;
    metadataRejected: number;
    permissionRejected: number;
    thresholdRejected: number;
    finalCount: number;
  };
  candidates: RetrievalResult[];
  finalResults: RetrievalResult[];
}

interface ExperimentConfig {
  mode: RetrievalMode;
  topK: number;
  threshold: number;
  denseWeight: number;
  keywordWeight: number;
  team: string;
  status: "" | DocumentStatus;
  classification: "" | Classification;
  environment: string;
  minimumVersion: string;
  enforcePermissions: boolean;
}

const DEFAULT_CONFIG: ExperimentConfig = {
  mode: "dense",
  topK: 5,
  threshold: 0.15,
  denseWeight: 0.7,
  keywordWeight: 0.3,
  team: "",
  status: "active",
  classification: "",
  environment: "",
  minimumVersion: "",
  enforcePermissions: false,
};

function buildApiConfig(config: ExperimentConfig) {
  const metadataFilters: Record<string, string | number> = {};
  if (config.team.trim()) metadataFilters.team = config.team.trim();
  if (config.status) metadataFilters.status = config.status;
  if (config.classification) {
    metadataFilters.classification = config.classification;
  }
  if (config.environment.trim()) {
    metadataFilters.environment = config.environment.trim();
  }
  if (config.minimumVersion.trim()) {
    metadataFilters.minimumVersion = Number(config.minimumVersion);
  }

  return {
    mode: config.mode,
    topK: config.topK,
    similarityThreshold: config.threshold,
    enforcePermissions: config.enforcePermissions,
    denseWeight: config.denseWeight,
    keywordWeight: config.keywordWeight,
    metadataFilters:
      Object.keys(metadataFilters).length > 0 ? metadataFilters : undefined,
  };
}

export function RetrievalLab() {
  const { knowledgeBaseId, userId, setSelectedTrace } = useLabContext();
  const [query, setQuery] = useState(
    "Who approves a P1 production rollback?",
  );
  const [abMode, setAbMode] = useState(false);
  const [configA, setConfigA] = useState<ExperimentConfig>(DEFAULT_CONFIG);
  const [configB, setConfigB] = useState<ExperimentConfig>({
    ...DEFAULT_CONFIG,
    mode: "keyword",
    status: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultA, setResultA] = useState<RetrieveResponse | null>(null);
  const [resultB, setResultB] = useState<RetrieveResponse | null>(null);

  const loadTrace = async (traceId: string) => {
    const response = await apiFetch<{ trace: QueryTrace }>(
      `/api/traces/${traceId}`,
    );
    setSelectedTrace(response.trace);
  };

  const runRetrieve = async (
    config: ExperimentConfig,
  ): Promise<RetrieveResponse> => {
    return apiFetch<RetrieveResponse>("/api/retrieve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        knowledgeBaseId,
        query,
        userId: userId || null,
        labType: "retrieval",
        config: buildApiConfig(config),
      }),
    });
  };

  const runExperiment = async () => {
    if (!knowledgeBaseId) {
      setError("Create and select a knowledge base first");
      return;
    }
    if (!query.trim()) {
      setError("Enter a query");
      return;
    }

    setBusy(true);
    setError(null);
    setResultB(null);

    try {
      if (abMode) {
        const [a, b] = await Promise.all([
          runRetrieve(configA),
          runRetrieve(configB),
        ]);
        setResultA(a);
        setResultB(b);
        await loadTrace(a.traceId);
      } else {
        const a = await runRetrieve(configA);
        setResultA(a);
        await loadTrace(a.traceId);
      }
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Retrieve failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-up">
      <section className="space-y-2">
        <Badge>Lab 2</Badge>
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
          Retrieval Engineering
        </h1>
        <p className="max-w-3xl text-sm text-[var(--muted)]">
          Inspect dense, keyword, and hybrid retrieval before generation.
          Compare the candidate set against final Top K evidence, tune Top K /
          threshold / filters, and A/B two configs on the same question.
        </p>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Experiment controls</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="retrieval-query">Query</Label>
            <Textarea
              id="retrieval-query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={abMode ? "secondary" : "default"}
              onClick={() => setAbMode(false)}
            >
              Single config
            </Button>
            <Button
              type="button"
              size="sm"
              variant={abMode ? "default" : "secondary"}
              onClick={() => setAbMode(true)}
            >
              A/B compare
            </Button>
            <span className="text-xs text-[var(--muted)]">
              Same query, two retrieval contracts
            </span>
          </div>

          <div className={`grid gap-4 ${abMode ? "xl:grid-cols-2" : ""}`}>
            <ConfigPanel
              title={abMode ? "Config A" : "Retrieval config"}
              config={configA}
              onChange={setConfigA}
              idPrefix="a"
            />
            {abMode ? (
              <ConfigPanel
                title="Config B"
                config={configB}
                onChange={setConfigB}
                idPrefix="b"
              />
            ) : null}
          </div>

          <Button
            disabled={busy || !query.trim()}
            onClick={() => void runExperiment()}
          >
            {busy
              ? abMode
                ? "Running A/B retrieval…"
                : "Running retrieval…"
              : abMode
                ? "Compare A/B retrieval"
                : "Run retrieval"}
          </Button>
          {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        </CardContent>
      </Card>

      {resultA ? (
        <div className={`grid gap-4 ${resultB ? "xl:grid-cols-2" : ""}`}>
          <RunOutput
            label={resultB ? "Config A" : "Retrieval output"}
            result={resultA}
            onInspectTrace={() => void loadTrace(resultA.traceId)}
          />
          {resultB ? (
            <RunOutput
              label="Config B"
              result={resultB}
              onInspectTrace={() => void loadTrace(resultB.traceId)}
            />
          ) : null}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-sm text-[var(--muted)]">
            Run retrieval to inspect the candidate pool, rejection reasons, and
            final Top K evidence. No generation happens in this lab.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ConfigPanel({
  title,
  config,
  onChange,
  idPrefix,
}: {
  title: string;
  config: ExperimentConfig;
  onChange: (next: ExperimentConfig) => void;
  idPrefix: string;
}) {
  const update = <K extends keyof ExperimentConfig>(
    key: K,
    value: ExperimentConfig[K],
  ) => onChange({ ...config, [key]: value });

  return (
    <div className="space-y-3 rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] p-3">
      <div className="text-sm font-medium">{title}</div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label htmlFor={`${idPrefix}-mode`}>Mode</Label>
          <Select
            id={`${idPrefix}-mode`}
            value={config.mode}
            onChange={(event) =>
              update("mode", event.target.value as RetrievalMode)
            }
          >
            <option value="dense">dense (vector)</option>
            <option value="keyword">keyword (lexical)</option>
            <option value="hybrid">hybrid</option>
          </Select>
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-topk`}>Top K</Label>
          <Input
            id={`${idPrefix}-topk`}
            type="number"
            min={1}
            max={10}
            value={config.topK}
            onChange={(event) => update("topK", Number(event.target.value))}
          />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-threshold`}>Similarity threshold</Label>
          <Input
            id={`${idPrefix}-threshold`}
            type="number"
            min={0}
            max={1}
            step={0.01}
            value={config.threshold}
            onChange={(event) =>
              update("threshold", Number(event.target.value))
            }
            disabled={config.mode === "keyword"}
          />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-status`}>Status filter</Label>
          <Select
            id={`${idPrefix}-status`}
            value={config.status}
            onChange={(event) =>
              update("status", event.target.value as ExperimentConfig["status"])
            }
          >
            <option value="">(none)</option>
            <option value="active">active</option>
            <option value="inactive">inactive</option>
            <option value="archived">archived</option>
          </Select>
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-team`}>Team filter</Label>
          <Input
            id={`${idPrefix}-team`}
            placeholder="devops / hr / finance"
            value={config.team}
            onChange={(event) => update("team", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-classification`}>Classification</Label>
          <Select
            id={`${idPrefix}-classification`}
            value={config.classification}
            onChange={(event) =>
              update(
                "classification",
                event.target.value as ExperimentConfig["classification"],
              )
            }
          >
            <option value="">(none)</option>
            <option value="public">public</option>
            <option value="internal">internal</option>
            <option value="confidential">confidential</option>
            <option value="restricted">restricted</option>
          </Select>
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-environment`}>Environment</Label>
          <Input
            id={`${idPrefix}-environment`}
            placeholder="production"
            value={config.environment}
            onChange={(event) => update("environment", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-minver`}>Minimum version</Label>
          <Input
            id={`${idPrefix}-minver`}
            type="number"
            min={1}
            placeholder="e.g. 2"
            value={config.minimumVersion}
            onChange={(event) => update("minimumVersion", event.target.value)}
          />
        </div>
      </div>

      {config.mode === "hybrid" ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label htmlFor={`${idPrefix}-dense-w`}>Dense weight</Label>
            <Input
              id={`${idPrefix}-dense-w`}
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={config.denseWeight}
              onChange={(event) =>
                update("denseWeight", Number(event.target.value))
              }
            />
          </div>
          <div>
            <Label htmlFor={`${idPrefix}-keyword-w`}>Keyword weight</Label>
            <Input
              id={`${idPrefix}-keyword-w`}
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={config.keywordWeight}
              onChange={(event) =>
                update("keywordWeight", Number(event.target.value))
              }
            />
          </div>
        </div>
      ) : null}

      <label className="flex items-center gap-2 text-sm">
        <input
          id={`${idPrefix}-permissions`}
          type="checkbox"
          checked={config.enforcePermissions}
          onChange={(event) =>
            update("enforcePermissions", event.target.checked)
          }
        />
        Enforce permissions (preview of Lab 4; uses selected user identity)
      </label>
    </div>
  );
}

function RunOutput({
  label,
  result,
  onInspectTrace,
}: {
  label: string;
  result: RetrieveResponse;
  onInspectTrace: () => void;
}) {
  const rejected = useMemo(
    () => result.candidates.filter((item) => !item.passedPermissionFilter),
    [result.candidates],
  );
  const passedCandidates = useMemo(
    () => result.candidates.filter((item) => item.passedPermissionFilter),
    [result.candidates],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
          {label}
        </h2>
        <Button size="sm" variant="secondary" onClick={onInspectTrace}>
          Inspect trace
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Latency" value={`${result.latencyMs} ms`} />
        <Stat label="Candidates" value={String(result.stats.candidateCount)} />
        <Stat label="Final" value={String(result.stats.finalCount)} />
        <Stat
          label="Threshold rejected"
          value={String(result.stats.thresholdRejected)}
        />
        <Stat
          label="Metadata rejected"
          value={String(result.stats.metadataRejected)}
        />
        <Stat
          label="Permission rejected"
          value={String(result.stats.permissionRejected)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Final evidence (Top K)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {result.finalResults.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No chunks survived filters into the final evidence set.
            </p>
          ) : (
            result.finalResults.map((chunk) => (
              <ChunkCard key={`final-${chunk.chunkId}`} chunk={chunk} />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Candidate pool ({passedCandidates.length} passed · {rejected.length}{" "}
            rejected)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {result.candidates.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No candidates returned for this query/config.
            </p>
          ) : (
            result.candidates.map((chunk) => (
              <ChunkCard
                key={`cand-${chunk.chunkId}-${chunk.rank}-${chunk.filterReason ?? "ok"}`}
                chunk={chunk}
                showFilterReason
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
        {label}
      </div>
      <div className="text-sm font-medium">{value}</div>
    </div>
  );
}

function ChunkCard({
  chunk,
  showFilterReason = false,
}: {
  chunk: RetrievalResult;
  showFilterReason?: boolean;
}) {
  const rejected = !chunk.passedPermissionFilter;
  return (
    <div
      className={`rounded-md border p-3 text-sm ${
        rejected
          ? "border-[var(--danger)]/40 bg-[var(--danger)]/5"
          : "border-[var(--border)]"
      }`}
    >
      <div className="mb-1 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
        <span>Rank {chunk.rank}</span>
        {typeof chunk.similarityScore === "number" ? (
          <span>Similarity {chunk.similarityScore.toFixed(3)}</span>
        ) : null}
        {typeof chunk.keywordScore === "number" ? (
          <span>Keyword {chunk.keywordScore.toFixed(3)}</span>
        ) : null}
        {typeof chunk.combinedScore === "number" ? (
          <span>Combined {chunk.combinedScore.toFixed(3)}</span>
        ) : null}
        <span>{chunk.documentTitle}</span>
        {chunk.documentStatus ? <span>status:{chunk.documentStatus}</span> : null}
        {chunk.documentTeam ? <span>team:{chunk.documentTeam}</span> : null}
        {typeof chunk.documentVersion === "number" ? (
          <span>v{chunk.documentVersion}</span>
        ) : null}
        {rejected ? <Badge>rejected</Badge> : <Badge>passed</Badge>}
      </div>
      {showFilterReason && chunk.filterReason ? (
        <p className="mb-2 text-xs text-[var(--danger)]">{chunk.filterReason}</p>
      ) : null}
      <p className="whitespace-pre-wrap text-[var(--foreground)]">
        {chunk.content}
      </p>
    </div>
  );
}
