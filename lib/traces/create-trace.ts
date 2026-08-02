import { getStore } from "@/lib/store";
import type {
  Citation,
  GenerationMode,
  LabType,
  RetrievalResult,
  TraceExperimentConfig,
} from "@/types";

export async function persistTrace(options: {
  knowledgeBaseId?: string | null;
  userId?: string | null;
  labType: LabType;
  query: string;
  mode: GenerationMode;
  retrievalConfig?: TraceExperimentConfig | null;
  promptTemplate?: string | null;
  systemPrompt?: string | null;
  evidencePrompt?: string | null;
  userPrompt?: string | null;
  retrievedChunkCount?: number;
  promptTokenEstimate?: number;
  completionTokenEstimate?: number;
  retrievalLatencyMs?: number;
  generationLatencyMs?: number;
  totalLatencyMs?: number;
  model?: string | null;
  response?: string | null;
  error?: string | null;
  citations?: Citation[];
  groundingStatus?: string | null;
  retrievalResults?: RetrievalResult[];
  candidateResults?: RetrievalResult[];
}) {
  const store = getStore();

  const trace = await store.createTrace({
    knowledge_base_id: options.knowledgeBaseId,
    user_id: options.userId,
    lab_type: options.labType,
    query: options.query,
    mode: options.mode,
    retrieval_config: options.retrievalConfig ?? null,
    prompt_template: options.promptTemplate ?? null,
    system_prompt: options.systemPrompt ?? null,
    evidence_prompt: options.evidencePrompt ?? null,
    user_prompt: options.userPrompt ?? null,
    retrieved_chunk_count: options.retrievedChunkCount ?? 0,
    prompt_token_estimate: options.promptTokenEstimate ?? 0,
    completion_token_estimate: options.completionTokenEstimate ?? 0,
    retrieval_latency_ms: options.retrievalLatencyMs ?? 0,
    generation_latency_ms: options.generationLatencyMs ?? 0,
    total_latency_ms: options.totalLatencyMs ?? 0,
    model: options.model ?? null,
    response: options.response ?? null,
    error: options.error ?? null,
    citations: options.citations ?? [],
    grounding_status: options.groundingStatus ?? null,
  });

  const rows = [
    ...(options.candidateResults ?? []).map((result) => ({
      query_trace_id: trace.id,
      chunk_id: result.chunkId,
      rank: result.rank,
      similarity_score: result.similarityScore ?? null,
      keyword_score: result.keywordScore ?? null,
      combined_score: result.combinedScore ?? null,
      passed_permission_filter: result.passedPermissionFilter,
      filter_reason: result.filterReason ?? null,
    })),
  ];

  // Prefer candidates when available; otherwise persist final evidence.
  if (rows.length === 0 && options.retrievalResults) {
    for (const result of options.retrievalResults) {
      rows.push({
        query_trace_id: trace.id,
        chunk_id: result.chunkId,
        rank: result.rank,
        similarity_score: result.similarityScore ?? null,
        keyword_score: result.keywordScore ?? null,
        combined_score: result.combinedScore ?? null,
        passed_permission_filter: result.passedPermissionFilter,
        filter_reason: result.filterReason ?? null,
      });
    }
  }

  if (rows.length > 0) {
    await store.createRetrievalResults(rows);
  }

  return trace;
}
