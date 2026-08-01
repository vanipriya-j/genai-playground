import { getConfig } from "@/lib/config";
import { getSupabaseAdmin } from "@/lib/supabase/client";
import {
  GSL_STORAGE_BUCKET,
  GSL_TABLES,
} from "@/lib/supabase/schema";
import type {
  ChunkRecord,
  DocumentPermission,
  DocumentRecord,
  KnowledgeBase,
  QueryTrace,
  RetrievalResultRecord,
  UserRecord,
} from "@/types";
import type {
  CreateChunkInput,
  CreateDocumentInput,
  CreateKnowledgeBaseInput,
  CreateRetrievalResultInput,
  CreateTraceInput,
  DataStore,
} from "@/lib/store/types";
import { AppError } from "@/lib/utils/errors";

function mapChunk(row: Record<string, unknown>): ChunkRecord {
  return {
    id: String(row.id),
    document_id: String(row.document_id),
    knowledge_base_id: String(row.knowledge_base_id),
    chunk_index: Number(row.chunk_index),
    content: String(row.content),
    token_count: Number(row.token_count ?? 0),
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    embedding: Array.isArray(row.embedding)
      ? (row.embedding as number[])
      : typeof row.embedding === "string"
        ? (JSON.parse(row.embedding) as number[])
        : null,
    created_at: String(row.created_at),
  };
}

export class SupabaseStore implements DataStore {
  private async ensureBucket(): Promise<void> {
    const supabase = getSupabaseAdmin();
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = buckets?.some(
      (bucket) => bucket.name === GSL_STORAGE_BUCKET,
    );
    if (!exists) {
      await supabase.storage.createBucket(GSL_STORAGE_BUCKET, {
        public: false,
      });
    }
  }

  async listKnowledgeBases(): Promise<KnowledgeBase[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.knowledgeBases)
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      throw new AppError("DB_ERROR", `Failed to list knowledge bases: ${error.message}`, 500);
    }
    return (data ?? []) as KnowledgeBase[];
  }

  async createKnowledgeBase(
    input: CreateKnowledgeBaseInput,
  ): Promise<KnowledgeBase> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.knowledgeBases)
      .insert({
        name: input.name,
        description: input.description ?? null,
      })
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError(
        "DB_ERROR",
        `Failed to create knowledge base: ${error?.message ?? "unknown"}`,
        500,
      );
    }
    return data as KnowledgeBase;
  }

  async getKnowledgeBase(id: string): Promise<KnowledgeBase | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.knowledgeBases)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      throw new AppError("DB_ERROR", "Failed to load knowledge base", 500);
    }
    return (data as KnowledgeBase | null) ?? null;
  }

  async listDocuments(knowledgeBaseId: string): Promise<DocumentRecord[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.documents)
      .select("*")
      .eq("knowledge_base_id", knowledgeBaseId)
      .order("created_at", { ascending: false });
    if (error) {
      throw new AppError("DB_ERROR", "Failed to list documents", 500);
    }
    return (data ?? []) as DocumentRecord[];
  }

  async getDocument(id: string): Promise<DocumentRecord | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.documents)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      throw new AppError("DB_ERROR", "Failed to load document", 500);
    }
    return (data as DocumentRecord | null) ?? null;
  }

  async createDocument(input: CreateDocumentInput): Promise<DocumentRecord> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.documents)
      .insert({
        knowledge_base_id: input.knowledge_base_id,
        title: input.title,
        file_name: input.file_name,
        file_type: input.file_type,
        storage_path: input.storage_path,
        status: input.status ?? "active",
        version: input.version ?? 1,
        team: input.team ?? null,
        classification: input.classification ?? "internal",
        environment: input.environment ?? "production",
        effective_date: input.effective_date ?? null,
        extracted_text: input.extracted_text ?? null,
        chunk_config: input.chunk_config ?? null,
      })
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError(
        "DB_ERROR",
        `Failed to create document: ${error?.message ?? "unknown"}`,
        500,
      );
    }
    return data as DocumentRecord;
  }

  async updateDocument(
    id: string,
    patch: Partial<DocumentRecord>,
  ): Promise<DocumentRecord> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.documents)
      .update({
        ...patch,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError("DB_ERROR", "Failed to update document", 500);
    }
    return data as DocumentRecord;
  }

  async deleteChunksForDocument(documentId: string): Promise<void> {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from(GSL_TABLES.chunks)
      .delete()
      .eq("document_id", documentId);
    if (error) {
      throw new AppError("DB_ERROR", "Failed to delete chunks", 500);
    }
  }

  async createChunks(inputs: CreateChunkInput[]): Promise<ChunkRecord[]> {
    if (inputs.length === 0) return [];
    const supabase = getSupabaseAdmin();
    const dimensions = getConfig().EMBEDDING_DIMENSIONS;

    const payload = inputs.map((input) => ({
      document_id: input.document_id,
      knowledge_base_id: input.knowledge_base_id,
      chunk_index: input.chunk_index,
      content: input.content,
      token_count: input.token_count,
      metadata: input.metadata,
      embedding: input.embedding,
    }));

    // Validate embedding dimensions before insert.
    for (const item of payload) {
      if (item.embedding && item.embedding.length !== dimensions) {
        throw new AppError(
          "EMBEDDING_DIMENSION_MISMATCH",
          `Embedding dimension mismatch: expected ${dimensions}`,
          500,
        );
      }
    }

    const { data, error } = await supabase
      .from(GSL_TABLES.chunks)
      .insert(payload)
      .select("*");
    if (error || !data) {
      throw new AppError(
        "DB_ERROR",
        `Failed to store chunks: ${error?.message ?? "unknown"}`,
        500,
        {
          reason: error?.message,
        },
      );
    }
    return data.map((row) => mapChunk(row as Record<string, unknown>));
  }

  async listChunksByKnowledgeBase(
    knowledgeBaseId: string,
  ): Promise<ChunkRecord[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.chunks)
      .select("*")
      .eq("knowledge_base_id", knowledgeBaseId)
      .order("chunk_index", { ascending: true });
    if (error) {
      throw new AppError("DB_ERROR", "Failed to list chunks", 500);
    }
    return (data ?? []).map((row) => mapChunk(row as Record<string, unknown>));
  }

  async listChunksByDocument(documentId: string): Promise<ChunkRecord[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.chunks)
      .select("*")
      .eq("document_id", documentId)
      .order("chunk_index", { ascending: true });
    if (error) {
      throw new AppError("DB_ERROR", "Failed to list document chunks", 500);
    }
    return (data ?? []).map((row) => mapChunk(row as Record<string, unknown>));
  }

  async getChunksByIds(ids: string[]): Promise<ChunkRecord[]> {
    if (ids.length === 0) return [];
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.chunks)
      .select("*")
      .in("id", ids);
    if (error) {
      throw new AppError("DB_ERROR", "Failed to load chunks", 500);
    }
    return (data ?? []).map((row) => mapChunk(row as Record<string, unknown>));
  }

  async listUsers(): Promise<UserRecord[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.users)
      .select("*");
    if (error) {
      throw new AppError("DB_ERROR", "Failed to list users", 500);
    }
    return (data ?? []) as UserRecord[];
  }

  async getUser(id: string): Promise<UserRecord | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.users)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      throw new AppError("DB_ERROR", "Failed to load user", 500);
    }
    return (data as UserRecord | null) ?? null;
  }

  async listPermissionsByDocumentIds(
    documentIds: string[],
  ): Promise<DocumentPermission[]> {
    if (documentIds.length === 0) return [];
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.documentPermissions)
      .select("*")
      .in("document_id", documentIds);
    if (error) {
      throw new AppError("DB_ERROR", "Failed to load permissions", 500);
    }
    return (data ?? []) as DocumentPermission[];
  }

  async saveFile(
    path: string,
    data: Buffer,
    contentType: string,
  ): Promise<string> {
    await this.ensureBucket();
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from(GSL_STORAGE_BUCKET)
      .upload(path, data, { contentType, upsert: true });
    if (error) {
      throw new AppError(
        "STORAGE_ERROR",
        `Failed to upload file: ${error.message}`,
        500,
      );
    }
    return path;
  }

  async readFile(path: string): Promise<Buffer | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(GSL_STORAGE_BUCKET)
      .download(path);
    if (error || !data) return null;
    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async createTrace(input: CreateTraceInput): Promise<QueryTrace> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.queryTraces)
      .insert({
        knowledge_base_id: input.knowledge_base_id ?? null,
        user_id: input.user_id ?? null,
        lab_type: input.lab_type,
        query: input.query,
        mode: input.mode,
        retrieval_config: input.retrieval_config ?? null,
        prompt_template: input.prompt_template ?? null,
        system_prompt: input.system_prompt ?? null,
        evidence_prompt: input.evidence_prompt ?? null,
        user_prompt: input.user_prompt ?? null,
        retrieved_chunk_count: input.retrieved_chunk_count ?? 0,
        prompt_token_estimate: input.prompt_token_estimate ?? 0,
        completion_token_estimate: input.completion_token_estimate ?? 0,
        retrieval_latency_ms: input.retrieval_latency_ms ?? 0,
        generation_latency_ms: input.generation_latency_ms ?? 0,
        total_latency_ms: input.total_latency_ms ?? 0,
        model: input.model ?? null,
        response: input.response ?? null,
        error: input.error ?? null,
        citations: input.citations ?? [],
        grounding_status: input.grounding_status ?? null,
      })
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError("DB_ERROR", "Failed to store query trace", 500);
    }
    return data as QueryTrace;
  }

  async createRetrievalResults(
    inputs: CreateRetrievalResultInput[],
  ): Promise<RetrievalResultRecord[]> {
    if (inputs.length === 0) return [];
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.retrievalResults)
      .insert(inputs)
      .select("*");
    if (error || !data) {
      throw new AppError("DB_ERROR", "Failed to store retrieval results", 500);
    }
    return data as RetrievalResultRecord[];
  }

  async listTraces(limit = 50): Promise<QueryTrace[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.queryTraces)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) {
      throw new AppError("DB_ERROR", "Failed to list traces", 500);
    }
    return (data ?? []) as QueryTrace[];
  }

  async getTrace(id: string): Promise<QueryTrace | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.queryTraces)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      throw new AppError("DB_ERROR", "Failed to load trace", 500);
    }
    return (data as QueryTrace | null) ?? null;
  }

  async listRetrievalResults(
    traceId: string,
  ): Promise<RetrievalResultRecord[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from(GSL_TABLES.retrievalResults)
      .select("*")
      .eq("query_trace_id", traceId)
      .order("rank", { ascending: true });
    if (error) {
      throw new AppError("DB_ERROR", "Failed to list retrieval results", 500);
    }
    return (data ?? []) as RetrievalResultRecord[];
  }
}
