import { randomUUID } from "crypto";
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

function nowIso(): string {
  return new Date().toISOString();
}

const DEMO_USERS: UserRecord[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Anita",
    email: "anita@example.com",
    team: "devops",
    role: "DevOps Engineer",
    clearance_level: 3,
    created_at: nowIso(),
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Ravi",
    email: "ravi@example.com",
    team: "hr",
    role: "HR Manager",
    clearance_level: 2,
    created_at: nowIso(),
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Meera",
    email: "meera@example.com",
    team: "finance",
    role: "Finance Manager",
    clearance_level: 2,
    created_at: nowIso(),
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    name: "Admin",
    email: "admin@example.com",
    team: "platform",
    role: "Platform Administrator",
    clearance_level: 5,
    created_at: nowIso(),
  },
];

export class MemoryStore implements DataStore {
  private knowledgeBases = new Map<string, KnowledgeBase>();
  private documents = new Map<string, DocumentRecord>();
  private chunks = new Map<string, ChunkRecord>();
  private users = new Map<string, UserRecord>(
    DEMO_USERS.map((user) => [user.id, user]),
  );
  private permissions = new Map<string, DocumentPermission>();
  private traces = new Map<string, QueryTrace>();
  private retrievalResults = new Map<string, RetrievalResultRecord>();
  private files = new Map<string, { data: Buffer; contentType: string }>();

  async reset(): Promise<void> {
    this.knowledgeBases.clear();
    this.documents.clear();
    this.chunks.clear();
    this.permissions.clear();
    this.traces.clear();
    this.retrievalResults.clear();
    this.files.clear();
    this.users = new Map(DEMO_USERS.map((user) => [user.id, { ...user }]));
  }

  async listKnowledgeBases(): Promise<KnowledgeBase[]> {
    return [...this.knowledgeBases.values()].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }

  async createKnowledgeBase(
    input: CreateKnowledgeBaseInput,
  ): Promise<KnowledgeBase> {
    const timestamp = nowIso();
    const record: KnowledgeBase = {
      id: randomUUID(),
      name: input.name,
      description: input.description ?? null,
      created_at: timestamp,
      updated_at: timestamp,
    };
    this.knowledgeBases.set(record.id, record);
    return record;
  }

  async getKnowledgeBase(id: string): Promise<KnowledgeBase | null> {
    return this.knowledgeBases.get(id) ?? null;
  }

  async listDocuments(knowledgeBaseId: string): Promise<DocumentRecord[]> {
    return [...this.documents.values()]
      .filter((doc) => doc.knowledge_base_id === knowledgeBaseId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async getDocument(id: string): Promise<DocumentRecord | null> {
    return this.documents.get(id) ?? null;
  }

  async createDocument(input: CreateDocumentInput): Promise<DocumentRecord> {
    const timestamp = nowIso();
    const record: DocumentRecord = {
      id: randomUUID(),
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
      created_at: timestamp,
      updated_at: timestamp,
    };
    this.documents.set(record.id, record);
    return record;
  }

  async updateDocument(
    id: string,
    patch: Partial<DocumentRecord>,
  ): Promise<DocumentRecord> {
    const existing = this.documents.get(id);
    if (!existing) {
      throw new Error(`Document not found: ${id}`);
    }
    const updated: DocumentRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      updated_at: nowIso(),
    };
    this.documents.set(id, updated);
    return updated;
  }

  async deleteChunksForDocument(documentId: string): Promise<void> {
    for (const [id, chunk] of this.chunks) {
      if (chunk.document_id === documentId) {
        this.chunks.delete(id);
      }
    }
  }

  async createChunks(inputs: CreateChunkInput[]): Promise<ChunkRecord[]> {
    const created: ChunkRecord[] = [];
    for (const input of inputs) {
      const record: ChunkRecord = {
        id: randomUUID(),
        document_id: input.document_id,
        knowledge_base_id: input.knowledge_base_id,
        chunk_index: input.chunk_index,
        content: input.content,
        token_count: input.token_count,
        metadata: input.metadata,
        embedding: input.embedding,
        created_at: nowIso(),
      };
      this.chunks.set(record.id, record);
      created.push(record);
    }
    return created;
  }

  async listChunksByKnowledgeBase(
    knowledgeBaseId: string,
  ): Promise<ChunkRecord[]> {
    return [...this.chunks.values()]
      .filter((chunk) => chunk.knowledge_base_id === knowledgeBaseId)
      .sort((a, b) => a.chunk_index - b.chunk_index);
  }

  async listChunksByDocument(documentId: string): Promise<ChunkRecord[]> {
    return [...this.chunks.values()]
      .filter((chunk) => chunk.document_id === documentId)
      .sort((a, b) => a.chunk_index - b.chunk_index);
  }

  async getChunksByIds(ids: string[]): Promise<ChunkRecord[]> {
    return ids
      .map((id) => this.chunks.get(id))
      .filter((chunk): chunk is ChunkRecord => Boolean(chunk));
  }

  async listUsers(): Promise<UserRecord[]> {
    return [...this.users.values()];
  }

  async getUser(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async listPermissionsByDocumentIds(
    documentIds: string[],
  ): Promise<DocumentPermission[]> {
    const idSet = new Set(documentIds);
    return [...this.permissions.values()].filter((permission) =>
      idSet.has(permission.document_id),
    );
  }

  async saveFile(
    path: string,
    data: Buffer,
    contentType: string,
  ): Promise<string> {
    this.files.set(path, { data, contentType });
    return path;
  }

  async readFile(path: string): Promise<Buffer | null> {
    return this.files.get(path)?.data ?? null;
  }

  async createTrace(input: CreateTraceInput): Promise<QueryTrace> {
    const record: QueryTrace = {
      id: randomUUID(),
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
      created_at: nowIso(),
    };
    this.traces.set(record.id, record);
    return record;
  }

  async createRetrievalResults(
    inputs: CreateRetrievalResultInput[],
  ): Promise<RetrievalResultRecord[]> {
    const created: RetrievalResultRecord[] = [];
    for (const input of inputs) {
      const record: RetrievalResultRecord = {
        id: randomUUID(),
        query_trace_id: input.query_trace_id,
        chunk_id: input.chunk_id ?? null,
        rank: input.rank,
        similarity_score: input.similarity_score ?? null,
        keyword_score: input.keyword_score ?? null,
        combined_score: input.combined_score ?? null,
        passed_permission_filter: input.passed_permission_filter,
        filter_reason: input.filter_reason ?? null,
        created_at: nowIso(),
      };
      this.retrievalResults.set(record.id, record);
      created.push(record);
    }
    return created;
  }

  async listTraces(limit = 50): Promise<QueryTrace[]> {
    return [...this.traces.values()]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }

  async getTrace(id: string): Promise<QueryTrace | null> {
    return this.traces.get(id) ?? null;
  }

  async listRetrievalResults(
    traceId: string,
  ): Promise<RetrievalResultRecord[]> {
    return [...this.retrievalResults.values()]
      .filter((result) => result.query_trace_id === traceId)
      .sort((a, b) => a.rank - b.rank);
  }

  /** Test helper: attach permissions for seeded documents. */
  upsertPermission(
    permission: Omit<DocumentPermission, "id" | "created_at"> & {
      id?: string;
    },
  ): DocumentPermission {
    const record: DocumentPermission = {
      id: permission.id ?? randomUUID(),
      document_id: permission.document_id,
      team: permission.team,
      role: permission.role,
      minimum_clearance_level: permission.minimum_clearance_level,
      can_read: permission.can_read,
      created_at: nowIso(),
    };
    this.permissions.set(record.id, record);
    return record;
  }
}

const globalStore = globalThis as typeof globalThis & {
  __genaiMemoryStore?: MemoryStore;
};

export function getMemoryStore(): MemoryStore {
  if (!globalStore.__genaiMemoryStore) {
    globalStore.__genaiMemoryStore = new MemoryStore();
  }
  return globalStore.__genaiMemoryStore;
}
