import { embedText } from "@/lib/ai/embeddings";
import { hybridSearch } from "@/lib/retrieval/hybrid-search";
import { keywordSearch } from "@/lib/retrieval/keyword-search";
import { documentMatchesFilters } from "@/lib/retrieval/metadata-filter";
import { evaluateDocumentPermission } from "@/lib/retrieval/permissions";
import { denseSearch } from "@/lib/retrieval/vector-search";
import { getStore } from "@/lib/store";
import type {
  DocumentRecord,
  RetrievalConfig,
  RetrievalResult,
  UserRecord,
} from "@/types";

export interface RetrievalExecution {
  candidates: RetrievalResult[];
  finalResults: RetrievalResult[];
  latencyMs: number;
  stats: {
    candidateCount: number;
    metadataRejected: number;
    permissionRejected: number;
    thresholdRejected: number;
    finalCount: number;
  };
}

async function loadDocumentMap(
  documentIds: string[],
): Promise<Map<string, DocumentRecord>> {
  const store = getStore();
  const unique = [...new Set(documentIds)];
  const entries = await Promise.all(
    unique.map(async (id) => {
      const document = await store.getDocument(id);
      return [id, document] as const;
    }),
  );

  const map = new Map<string, DocumentRecord>();
  for (const [id, document] of entries) {
    if (document) map.set(id, document);
  }
  return map;
}

function toResult(options: {
  chunkId: string;
  document: DocumentRecord;
  content: string;
  rank: number;
  similarityScore?: number;
  keywordScore?: number;
  combinedScore?: number;
  metadata: Record<string, unknown>;
  passedPermissionFilter: boolean;
  filterReason?: string;
}): RetrievalResult {
  return {
    chunkId: options.chunkId,
    documentId: options.document.id,
    documentTitle: options.document.title,
    content: options.content,
    rank: options.rank,
    similarityScore: options.similarityScore,
    keywordScore: options.keywordScore,
    combinedScore: options.combinedScore,
    metadata: {
      ...options.metadata,
      version: options.document.version,
      status: options.document.status,
      team: options.document.team,
      classification: options.document.classification,
      environment: options.document.environment,
    },
    passedPermissionFilter: options.passedPermissionFilter,
    filterReason: options.filterReason,
    documentVersion: options.document.version,
    documentStatus: options.document.status,
    documentTeam: options.document.team,
    classification: options.document.classification,
  };
}

export async function retrieve(options: {
  knowledgeBaseId: string;
  query: string;
  config: RetrievalConfig;
  user?: UserRecord | null;
}): Promise<RetrievalExecution> {
  const started = Date.now();
  const store = getStore();
  const chunks = await store.listChunksByKnowledgeBase(options.knowledgeBaseId);
  const documents = await loadDocumentMap(chunks.map((chunk) => chunk.document_id));
  const permissions = await store.listPermissionsByDocumentIds(
    [...documents.keys()],
  );

  const candidateLimit = Math.max(options.config.topK * 5, 25);
  let raw: Array<{
    chunkId: string;
    content: string;
    metadata: Record<string, unknown>;
    documentId: string;
    similarityScore?: number;
    keywordScore?: number;
    combinedScore?: number;
  }> = [];

  if (options.config.mode === "dense" || options.config.mode === "hybrid") {
    const queryEmbedding = await embedText(options.query);
    const denseHits = denseSearch({
      queryEmbedding,
      chunks,
      limit: candidateLimit,
      // Threshold applied later so learners can inspect rejected candidates.
      similarityThreshold: 0,
    });

    if (options.config.mode === "dense") {
      raw = denseHits.map((hit) => ({
        chunkId: hit.chunk.id,
        content: hit.chunk.content,
        metadata: hit.chunk.metadata,
        documentId: hit.chunk.document_id,
        similarityScore: hit.similarityScore,
        combinedScore: hit.similarityScore,
      }));
    } else {
      const keywordHits = keywordSearch({
        query: options.query,
        chunks,
        limit: candidateLimit,
      });
      const hybridHits = hybridSearch({
        denseHits,
        keywordHits,
        denseWeight: options.config.denseWeight,
        keywordWeight: options.config.keywordWeight,
        limit: candidateLimit,
      });
      raw = hybridHits.map((hit) => ({
        chunkId: hit.chunk.id,
        content: hit.chunk.content,
        metadata: hit.chunk.metadata,
        documentId: hit.chunk.document_id,
        similarityScore: hit.similarityScore,
        keywordScore: hit.keywordScore,
        combinedScore: hit.combinedScore,
      }));
    }
  } else {
    const keywordHits = keywordSearch({
      query: options.query,
      chunks,
      limit: candidateLimit,
    });
    raw = keywordHits.map((hit) => ({
      chunkId: hit.chunk.id,
      content: hit.chunk.content,
      metadata: hit.chunk.metadata,
      documentId: hit.chunk.document_id,
      keywordScore: hit.keywordScore,
      combinedScore: hit.keywordScore,
    }));
  }

  let metadataRejected = 0;
  let permissionRejected = 0;
  let thresholdRejected = 0;

  const candidates: RetrievalResult[] = [];
  const authorised: RetrievalResult[] = [];

  for (const [index, item] of raw.entries()) {
    const document = documents.get(item.documentId);
    if (!document) continue;

    const threshold = options.config.similarityThreshold ?? 0;
    if (
      options.config.mode !== "keyword" &&
      typeof item.similarityScore === "number" &&
      item.similarityScore < threshold
    ) {
      thresholdRejected += 1;
      candidates.push(
        toResult({
          chunkId: item.chunkId,
          document,
          content: item.content,
          rank: index + 1,
          similarityScore: item.similarityScore,
          keywordScore: item.keywordScore,
          combinedScore: item.combinedScore,
          metadata: item.metadata,
          passedPermissionFilter: false,
          filterReason: "threshold: similarity below cutoff",
        }),
      );
      continue;
    }

    const metadataDecision = documentMatchesFilters(
      document,
      options.config.metadataFilters,
    );
    if (!metadataDecision.passed) {
      metadataRejected += 1;
      candidates.push(
        toResult({
          chunkId: item.chunkId,
          document,
          content: item.content,
          rank: index + 1,
          similarityScore: item.similarityScore,
          keywordScore: item.keywordScore,
          combinedScore: item.combinedScore,
          metadata: item.metadata,
          passedPermissionFilter: false,
          filterReason: metadataDecision.reason,
        }),
      );
      continue;
    }

    if (options.config.enforcePermissions) {
      const permissionDecision = evaluateDocumentPermission({
        document,
        user: options.user ?? null,
        permissions,
      });
      if (!permissionDecision.allowed) {
        permissionRejected += 1;
        candidates.push(
          toResult({
            chunkId: item.chunkId,
            document,
            // Do not expose restricted content in candidate payloads for non-admin inspectors.
            content:
              options.user?.role === "Platform Administrator"
                ? item.content
                : "[REDACTED]",
            rank: index + 1,
            similarityScore: item.similarityScore,
            keywordScore: item.keywordScore,
            combinedScore: item.combinedScore,
            metadata: {
              ...item.metadata,
              redacted: options.user?.role !== "Platform Administrator",
            },
            passedPermissionFilter: false,
            filterReason: permissionDecision.reason,
          }),
        );
        continue;
      }
    }

    const result = toResult({
      chunkId: item.chunkId,
      document,
      content: item.content,
      rank: index + 1,
      similarityScore: item.similarityScore,
      keywordScore: item.keywordScore,
      combinedScore: item.combinedScore,
      metadata: item.metadata,
      passedPermissionFilter: true,
    });
    candidates.push(result);
    authorised.push(result);
  }

  const finalResults = authorised.slice(0, options.config.topK).map((result, index) => ({
    ...result,
    rank: index + 1,
  }));

  return {
    candidates,
    finalResults,
    latencyMs: Date.now() - started,
    stats: {
      candidateCount: candidates.length,
      metadataRejected,
      permissionRejected,
      thresholdRejected,
      finalCount: finalResults.length,
    },
  };
}
