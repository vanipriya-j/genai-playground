"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { useLabContext } from "@/components/layout/lab-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, ClientApiError } from "@/lib/client/api";
import type { DocumentRecord, KnowledgeBase } from "@/types";

interface ChunkPreview {
  chunkNumber: number;
  tokenEstimate: number;
  text: string;
  metadata: Record<string, unknown>;
  sourceDocument?: unknown;
}

export function UploadIngestPanel() {
  const {
    knowledgeBases,
    knowledgeBaseId,
    setKnowledgeBaseId,
    refreshCatalog,
  } = useLabContext();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [team, setTeam] = useState("devops");
  const [classification, setClassification] = useState("internal");
  const [chunkSize, setChunkSize] = useState(500);
  const [chunkOverlap, setChunkOverlap] = useState(75);
  const [strategy, setStrategy] = useState("paragraph");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [chunks, setChunks] = useState<ChunkPreview[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [busy, setBusy] = useState(false);

  const selectedKnowledgeBase = useMemo(
    () => knowledgeBases.find((kb) => kb.id === knowledgeBaseId) ?? null,
    [knowledgeBases, knowledgeBaseId],
  );

  const canCreate = !busy && name.trim().length > 0;
  const canUpload = !busy && Boolean(knowledgeBaseId) && Boolean(file);

  useEffect(() => {
    const controller = new AbortController();
    async function run() {
      try {
        if (!knowledgeBaseId) {
          startTransition(() => setDocuments([]));
          return;
        }
        const response = await apiFetch<{ documents: DocumentRecord[] }>(
          `/api/documents?knowledgeBaseId=${knowledgeBaseId}`,
        );
        if (!controller.signal.aborted) {
          startTransition(() => setDocuments(response.documents));
        }
      } catch {
        if (!controller.signal.aborted) {
          startTransition(() => setDocuments([]));
        }
      }
    }
    void run();
    return () => controller.abort();
  }, [knowledgeBaseId]);

  const createKnowledgeBase = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await apiFetch<{ knowledgeBase: KnowledgeBase }>(
        "/api/knowledge-bases",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, description }),
        },
      );
      setStatus(
        `Step 1 done: created “${response.knowledgeBase.name}”. Now choose a file in Step 2.`,
      );
      setName("");
      setDescription("");
      setKnowledgeBaseId(response.knowledgeBase.id);
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  };

  const uploadAndIngest = async () => {
    if (!knowledgeBaseId) {
      setError("Step 1 first: create or select a knowledge base");
      return;
    }
    if (!file) {
      setError("Step 2: choose a .md or .txt file before uploading");
      return;
    }

    setBusy(true);
    setError(null);
    setStatus("Uploading and extracting…");

    let stage: "upload" | "ingest" = "upload";
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("knowledgeBaseId", knowledgeBaseId);
      if (title) form.set("title", title);
      form.set("team", team);
      form.set("classification", classification);

      const upload = await apiFetch<{
        document: DocumentRecord;
        extractedTextPreview: string;
      }>("/api/documents/upload", {
        method: "POST",
        body: form,
      });

      setDocument(upload.document);
      setPreview(upload.extractedTextPreview);
      setStatus("Uploaded. Generating embeddings + storing chunks…");

      stage = "ingest";
      const ingest = await apiFetch<{
        document: DocumentRecord;
        summary: {
          chunkCount: number;
          totalTokens: number;
          strategy: string;
          chunkSize: number;
          chunkOverlap: number;
        };
        chunkPreview: ChunkPreview[];
      }>("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: upload.document.id,
          title: title || undefined,
          team,
          classification,
          chunkConfig: {
            chunkSize,
            chunkOverlap,
            strategy,
          },
        }),
      });

      setDocument(ingest.document);
      setChunks(ingest.chunkPreview);
      setStatus(
        `Done: ingested ${ingest.summary.chunkCount} chunks (${ingest.summary.totalTokens} estimated tokens) into “${selectedKnowledgeBase?.name ?? "selected KB"}”.`,
      );
      setFile(null);
      const fileInput = globalThis.document.getElementById(
        "file",
      ) as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";

      const docsResponse = await apiFetch<{ documents: DocumentRecord[] }>(
        `/api/documents?knowledgeBaseId=${knowledgeBaseId}`,
      );
      setDocuments(docsResponse.documents);
    } catch (err) {
      if (err instanceof ClientApiError) {
        const detail =
          typeof err.details === "object" && err.details
            ? ` ${JSON.stringify(err.details).slice(0, 200)}`
            : "";
        setError(
          `${stage} failed [${err.status || "error"} ${err.code}] ${err.message}${detail}`,
        );
      } else if (err instanceof Error) {
        setError(`${stage} failed: ${err.message}`);
      } else {
        setError(`${stage} failed`);
      }
      setStatus(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-up">
      <Card className="border-[var(--accent)]/40 bg-[var(--accent-soft)]/40">
        <CardContent className="space-y-2 py-4 text-sm">
          <p className="font-medium">How this page works</p>
          <ol className="list-decimal space-y-1 pl-5 text-[var(--muted)]">
            <li>
              <strong>Create or select</strong> a knowledge base (folder for docs).
            </li>
            <li>
              <strong>Choose a file</strong> (.md / .txt). Required before upload.
            </li>
            <li>
              Click <strong>Upload, chunk, embed, store</strong> — that one button
              does upload + chunking + embeddings + DB save.
            </li>
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 1 · Knowledge base</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-[var(--muted)]">
            A knowledge base is just a named container. Create one once, then keep
            uploading files into it.
          </p>

          <div>
            <Label htmlFor="kb-select">Use this knowledge base</Label>
            <Select
              id="kb-select"
              value={knowledgeBaseId}
              onChange={(event) => setKnowledgeBaseId(event.target.value)}
              disabled={knowledgeBases.length === 0}
            >
              {knowledgeBases.length === 0 ? (
                <option value="">No knowledge bases yet — create one below</option>
              ) : (
                knowledgeBases.map((kb) => (
                  <option key={kb.id} value={kb.id}>
                    {kb.name}
                  </option>
                ))
              )}
            </Select>
          </div>

          {selectedKnowledgeBase ? (
            <div className="rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] px-3 py-2 text-sm">
              Selected: <strong>{selectedKnowledgeBase.name}</strong>
              <div className="text-xs text-[var(--muted)]">
                Uploads go into this KB
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--warning)]">
              No KB selected yet. Create one below.
            </p>
          )}

          <div className="border-t border-[var(--border)] pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
              Or create a new one
            </p>
            <div className="space-y-3">
              <div>
                <Label htmlFor="kb-name">Name</Label>
                <Input
                  id="kb-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Incident Management"
                />
              </div>
              <div>
                <Label htmlFor="kb-description">Description</Label>
                <Textarea
                  id="kb-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="P1 runbooks, deployment and rollback policies"
                />
              </div>
              <Button
                data-testid="create-knowledge-base"
                disabled={!canCreate}
                onClick={() => void createKnowledgeBase()}
              >
                {busy ? "Creating…" : "Create knowledge base"}
              </Button>
              <p className="text-xs text-[var(--muted)]">
                Create stays disabled until you type a name. After create, the
                form clears so you can make another KB if you want.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 2 · Upload and ingest a file</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-[var(--muted)]">
            Yes — this depends on choosing a file. No file = button stays off.
            Target KB:{" "}
            <strong>{selectedKnowledgeBase?.name ?? "none selected"}</strong>
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label htmlFor="file">Source file (required)</Label>
              <Input
                id="file"
                type="file"
                accept=".txt,.md,.markdown,.json,.csv,text/plain,text/markdown"
                onChange={(event) => {
                  const next = event.target.files?.[0] ?? null;
                  setFile(next);
                  if (next && !title) {
                    setTitle(next.name.replace(/\.[^.]+$/, ""));
                  }
                }}
              />
              <p className="mt-1 text-xs text-[var(--muted)]">
                {file
                  ? `Selected: ${file.name}`
                  : "No file chosen yet — pick a .md or .txt file"}
              </p>
            </div>
            <div>
              <Label htmlFor="title">Document title</Label>
              <Input
                id="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="P1 Incident Runbook v2"
              />
            </div>
            <div>
              <Label htmlFor="team">Team</Label>
              <Select
                id="team"
                value={team}
                onChange={(e) => setTeam(e.target.value)}
              >
                <option value="devops">devops</option>
                <option value="hr">hr</option>
                <option value="finance">finance</option>
                <option value="platform">platform</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="classification">Classification</Label>
              <Select
                id="classification"
                value={classification}
                onChange={(e) => setClassification(e.target.value)}
              >
                <option value="public">public</option>
                <option value="internal">internal</option>
                <option value="confidential">confidential</option>
                <option value="restricted">restricted</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="chunk-size">Chunk size</Label>
              <Input
                id="chunk-size"
                type="number"
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="chunk-overlap">Chunk overlap</Label>
              <Input
                id="chunk-overlap"
                type="number"
                value={chunkOverlap}
                onChange={(e) => setChunkOverlap(Number(e.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="strategy">Strategy</Label>
              <Select
                id="strategy"
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
              >
                <option value="paragraph">paragraph-aware</option>
                <option value="markdown-heading">markdown-heading-aware</option>
                <option value="fixed">fixed</option>
              </Select>
            </div>
          </div>

          <Button disabled={!canUpload} onClick={() => void uploadAndIngest()}>
            {busy
              ? "Working…"
              : !knowledgeBaseId
                ? "Select a knowledge base first"
                : !file
                  ? "Choose a file first"
                  : "Upload, chunk, embed, store"}
          </Button>

          {status ? (
            <p className="text-sm text-[var(--success)]">{status}</p>
          ) : null}
          {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

          {preview ? (
            <div>
              <Label>Extracted text preview</Label>
              <pre className="mt-1 max-h-48 overflow-auto rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] p-3 text-xs">
                {preview}
              </pre>
            </div>
          ) : null}

          {document ? (
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge>doc: {document.title}</Badge>
              <Badge>status: {document.status}</Badge>
              <Badge>version: {document.version}</Badge>
              <Badge>chunks: {chunks.length}</Badge>
            </div>
          ) : null}

          {chunks.length > 0 ? (
            <div className="space-y-2">
              <Label>Chunk preview</Label>
              {chunks.slice(0, 8).map((chunk) => (
                <div
                  key={chunk.chunkNumber}
                  className="rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] p-3"
                >
                  <div className="mb-1 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
                    <span>Chunk {chunk.chunkNumber}</span>
                    <span>{chunk.tokenEstimate} tokens</span>
                    <span>{String(chunk.sourceDocument ?? "")}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{chunk.text}</p>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Documents in{" "}
            {selectedKnowledgeBase?.name
              ? `“${selectedKnowledgeBase.name}”`
              : "selected knowledge base"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {documents.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No documents ingested yet in this knowledge base.
            </p>
          ) : (
            documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] px-3 py-2 text-sm"
              >
                <div>
                  <div className="font-medium">{doc.title}</div>
                  <div className="text-xs text-[var(--muted)]">
                    {doc.file_name} · v{doc.version} · {doc.team ?? "no-team"} ·{" "}
                    {doc.classification}
                  </div>
                </div>
                <Badge>{doc.status}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
