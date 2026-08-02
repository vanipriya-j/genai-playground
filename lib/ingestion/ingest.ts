import { embedTexts } from "@/lib/ai/embeddings";
import {
  createChunks,
  DEFAULT_CHUNK_CONFIG,
  type ChunkDraft,
} from "@/lib/ingestion/chunk";
import { getStore } from "@/lib/store";
import type { ChunkConfig, ChunkRecord, DocumentRecord } from "@/types";
import { AppError } from "@/lib/utils/errors";

export interface IngestResult {
  document: DocumentRecord;
  chunks: ChunkRecord[];
  chunkPreview: ChunkDraft[];
  summary: {
    chunkCount: number;
    totalTokens: number;
    strategy: ChunkConfig["strategy"];
    chunkSize: number;
    chunkOverlap: number;
  };
}

export async function ingestDocument(options: {
  documentId: string;
  chunkConfig?: Partial<ChunkConfig>;
  metadata?: Partial<
    Pick<
      DocumentRecord,
      | "title"
      | "status"
      | "version"
      | "team"
      | "classification"
      | "environment"
      | "effective_date"
    >
  >;
}): Promise<IngestResult> {
  const store = getStore();
  const document = await store.getDocument(options.documentId);

  if (!document) {
    throw new AppError("DOCUMENT_NOT_FOUND", "Document not found", 404);
  }

  let text = document.extracted_text;
  if (!text) {
    const file = await store.readFile(document.storage_path);
    if (!file) {
      throw new AppError(
        "SOURCE_FILE_MISSING",
        "Uploaded source file could not be found",
        404,
      );
    }
    text = file.toString("utf8");
  }

  if (!text.trim()) {
    throw new AppError(
      "EMPTY_DOCUMENT",
      "Document has no extractable text to ingest",
      400,
    );
  }

  const chunkConfig: ChunkConfig = {
    ...DEFAULT_CHUNK_CONFIG,
    ...options.chunkConfig,
  };

  const drafts = createChunks(text, chunkConfig, {
    sourceDocument: options.metadata?.title ?? document.title,
    title: options.metadata?.title ?? document.title,
    documentId: document.id,
    team: options.metadata?.team ?? document.team,
    classification: options.metadata?.classification ?? document.classification,
    environment: options.metadata?.environment ?? document.environment,
    version: options.metadata?.version ?? document.version,
    status: options.metadata?.status ?? document.status,
  });

  if (drafts.length === 0) {
    throw new AppError(
      "CHUNKING_FAILED",
      "Chunking produced no chunks from the document",
      400,
    );
  }

  const embeddings = await embedTexts(drafts.map((draft) => draft.content));

  await store.deleteChunksForDocument(document.id);

  const chunkRecords = await store.createChunks(
    drafts.map((draft, index) => ({
      document_id: document.id,
      knowledge_base_id: document.knowledge_base_id,
      chunk_index: draft.chunkIndex,
      content: draft.content,
      token_count: draft.tokenCount,
      metadata: draft.metadata,
      embedding: embeddings[index] ?? null,
    })),
  );

  const metadataPatch = Object.fromEntries(
    Object.entries(options.metadata ?? {}).filter(
      ([, value]) => value !== undefined,
    ),
  ) as Partial<DocumentRecord>;

  const updated = await store.updateDocument(document.id, {
    ...metadataPatch,
    extracted_text: text,
    chunk_config: chunkConfig,
  });

  const totalTokens = drafts.reduce((sum, draft) => sum + draft.tokenCount, 0);

  return {
    document: updated,
    chunks: chunkRecords,
    chunkPreview: drafts,
    summary: {
      chunkCount: chunkRecords.length,
      totalTokens,
      strategy: chunkConfig.strategy,
      chunkSize: chunkConfig.chunkSize,
      chunkOverlap: chunkConfig.chunkOverlap,
    },
  };
}
