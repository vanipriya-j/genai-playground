export type DocumentStatus = "active" | "inactive" | "archived";
export type Classification =
  | "public"
  | "internal"
  | "confidential"
  | "restricted";
export type RetrievalMode = "dense" | "keyword" | "hybrid";
export type LabType =
  | "llm-vs-rag"
  | "retrieval"
  | "cag-vs-rag"
  | "permissions";
export type GenerationMode = "no-context" | "rag" | "full-context";
export type ChunkStrategy = "paragraph" | "markdown-heading" | "fixed";

export interface KnowledgeBase {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentRecord {
  id: string;
  knowledge_base_id: string;
  title: string;
  file_name: string;
  file_type: string;
  storage_path: string;
  status: DocumentStatus;
  version: number;
  team: string | null;
  classification: Classification;
  environment: string | null;
  effective_date: string | null;
  extracted_text: string | null;
  chunk_config: ChunkConfig | null;
  created_at: string;
  updated_at: string;
}

export interface ChunkConfig {
  chunkSize: number;
  chunkOverlap: number;
  strategy: ChunkStrategy;
}

export interface ChunkRecord {
  id: string;
  document_id: string;
  knowledge_base_id: string;
  chunk_index: number;
  content: string;
  token_count: number;
  metadata: Record<string, unknown>;
  embedding: number[] | null;
  created_at: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  team: string;
  role: string;
  clearance_level: number;
  created_at: string;
}

export interface DocumentPermission {
  id: string;
  document_id: string;
  team: string | null;
  role: string | null;
  minimum_clearance_level: number;
  can_read: boolean;
  created_at: string;
}

export interface RetrievalConfig {
  mode: RetrievalMode;
  topK: number;
  similarityThreshold?: number;
  metadataFilters?: MetadataFilters;
  enforcePermissions: boolean;
  denseWeight?: number;
  keywordWeight?: number;
}

/** Observability metrics attached to Lab 3 (and optionally other) traces. */
export interface ContextMetrics {
  executionMode: "rag" | "full-context";
  documentCount: number;
  documentIds: string[];
  documentTitles: string[];
  chunkCount: number;
  contextTokenEstimate: number;
  promptConstructionLatencyMs: number;
  promptTokenEstimate: number;
  completionTokenEstimate: number;
  inputCostUsd: number;
  outputCostUsd: number;
  estimatedCostUsd: number;
  pricingModel: string;
  inputPer1M: number;
  outputPer1M: number;
}

export interface CagTraceConfig {
  kind: "cag";
  documentIds: string[];
  documentTitles: string[];
  documentCount: number;
  contextTokenEstimate: number;
  metrics: ContextMetrics;
}

export type TraceExperimentConfig =
  | (RetrievalConfig & { kind?: "rag"; metrics?: ContextMetrics })
  | CagTraceConfig;

export interface MetadataFilters {
  team?: string;
  status?: DocumentStatus;
  classification?: Classification;
  environment?: string;
  documentId?: string;
  minimumVersion?: number;
}

export interface RetrievalResult {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  content: string;
  rank: number;
  similarityScore?: number;
  keywordScore?: number;
  combinedScore?: number;
  metadata: Record<string, unknown>;
  passedPermissionFilter: boolean;
  filterReason?: string;
  documentVersion?: number;
  documentStatus?: DocumentStatus;
  documentTeam?: string | null;
  classification?: Classification;
}

export interface QueryTrace {
  id: string;
  knowledge_base_id: string | null;
  user_id: string | null;
  lab_type: LabType;
  query: string;
  mode: GenerationMode;
  retrieval_config: TraceExperimentConfig | null;
  prompt_template: string | null;
  system_prompt: string | null;
  evidence_prompt: string | null;
  user_prompt: string | null;
  retrieved_chunk_count: number;
  prompt_token_estimate: number;
  completion_token_estimate: number;
  retrieval_latency_ms: number;
  generation_latency_ms: number;
  total_latency_ms: number;
  model: string | null;
  response: string | null;
  error: string | null;
  citations: Citation[];
  grounding_status: string | null;
  created_at: string;
}

export interface RetrievalResultRecord {
  id: string;
  query_trace_id: string;
  chunk_id: string | null;
  rank: number;
  similarity_score: number | null;
  keyword_score: number | null;
  combined_score: number | null;
  passed_permission_filter: boolean;
  filter_reason: string | null;
  created_at: string;
}

export interface Citation {
  sourceIndex: number;
  documentId: string;
  documentTitle: string;
  chunkId: string;
  chunkIndex: number;
  excerpt: string;
}

export interface PromptParts {
  system: string;
  evidence: string;
  user: string;
  fullPrompt: string;
  tokenEstimate: number;
}

export interface GenerationResult {
  response: string;
  model: string;
  promptTokenEstimate: number;
  completionTokenEstimate: number;
  latencyMs: number;
  citations: Citation[];
  prompt: PromptParts;
  error?: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
