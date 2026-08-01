import type {
  ChunkRecord,
  DocumentPermission,
  DocumentRecord,
  KnowledgeBase,
  QueryTrace,
  RetrievalResultRecord,
  UserRecord,
} from "@/types";

export interface CreateKnowledgeBaseInput {
  name: string;
  description?: string | null;
}

export interface CreateDocumentInput {
  knowledge_base_id: string;
  title: string;
  file_name: string;
  file_type: string;
  storage_path: string;
  status?: DocumentRecord["status"];
  version?: number;
  team?: string | null;
  classification?: DocumentRecord["classification"];
  environment?: string | null;
  effective_date?: string | null;
  extracted_text?: string | null;
  chunk_config?: DocumentRecord["chunk_config"];
}

export interface CreateChunkInput {
  document_id: string;
  knowledge_base_id: string;
  chunk_index: number;
  content: string;
  token_count: number;
  metadata: Record<string, unknown>;
  embedding: number[] | null;
}

export interface CreateTraceInput {
  knowledge_base_id?: string | null;
  user_id?: string | null;
  lab_type: QueryTrace["lab_type"];
  query: string;
  mode: QueryTrace["mode"];
  retrieval_config?: QueryTrace["retrieval_config"];
  prompt_template?: string | null;
  system_prompt?: string | null;
  evidence_prompt?: string | null;
  user_prompt?: string | null;
  retrieved_chunk_count?: number;
  prompt_token_estimate?: number;
  completion_token_estimate?: number;
  retrieval_latency_ms?: number;
  generation_latency_ms?: number;
  total_latency_ms?: number;
  model?: string | null;
  response?: string | null;
  error?: string | null;
  citations?: QueryTrace["citations"];
  grounding_status?: string | null;
}

export interface CreateRetrievalResultInput {
  query_trace_id: string;
  chunk_id?: string | null;
  rank: number;
  similarity_score?: number | null;
  keyword_score?: number | null;
  combined_score?: number | null;
  passed_permission_filter: boolean;
  filter_reason?: string | null;
}

export interface DataStore {
  listKnowledgeBases(): Promise<KnowledgeBase[]>;
  createKnowledgeBase(input: CreateKnowledgeBaseInput): Promise<KnowledgeBase>;
  getKnowledgeBase(id: string): Promise<KnowledgeBase | null>;

  listDocuments(knowledgeBaseId: string): Promise<DocumentRecord[]>;
  getDocument(id: string): Promise<DocumentRecord | null>;
  createDocument(input: CreateDocumentInput): Promise<DocumentRecord>;
  updateDocument(
    id: string,
    patch: Partial<DocumentRecord>,
  ): Promise<DocumentRecord>;

  deleteChunksForDocument(documentId: string): Promise<void>;
  createChunks(inputs: CreateChunkInput[]): Promise<ChunkRecord[]>;
  listChunksByKnowledgeBase(knowledgeBaseId: string): Promise<ChunkRecord[]>;
  listChunksByDocument(documentId: string): Promise<ChunkRecord[]>;
  getChunksByIds(ids: string[]): Promise<ChunkRecord[]>;

  listUsers(): Promise<UserRecord[]>;
  getUser(id: string): Promise<UserRecord | null>;
  listPermissionsByDocumentIds(
    documentIds: string[],
  ): Promise<DocumentPermission[]>;

  saveFile(path: string, data: Buffer, contentType: string): Promise<string>;
  readFile(path: string): Promise<Buffer | null>;

  createTrace(input: CreateTraceInput): Promise<QueryTrace>;
  createRetrievalResults(
    inputs: CreateRetrievalResultInput[],
  ): Promise<RetrievalResultRecord[]>;
  listTraces(limit?: number): Promise<QueryTrace[]>;
  getTrace(id: string): Promise<QueryTrace | null>;
  listRetrievalResults(traceId: string): Promise<RetrievalResultRecord[]>;

  reset?(): Promise<void>;
}
