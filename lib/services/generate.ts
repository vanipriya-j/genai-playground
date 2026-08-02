import { estimateGenerationCost } from "@/lib/ai/cost-estimation";
import { generateFromPrompt } from "@/lib/ai/generation";
import { getAiProvider } from "@/lib/ai/provider";
import { estimateTokens } from "@/lib/ai/token-estimation";
import { buildCagPrompt } from "@/lib/prompts/cag";
import { buildNoContextPrompt } from "@/lib/prompts/no-context";
import { buildRagPrompt } from "@/lib/prompts/rag";
import { retrieve } from "@/lib/retrieval/retrieve";
import { getStore } from "@/lib/store";
import { persistTrace } from "@/lib/traces/create-trace";
import type {
  Citation,
  ContextMetrics,
  GenerationMode,
  LabType,
  PromptParts,
  RetrievalConfig,
  RetrievalResult,
  TraceExperimentConfig,
} from "@/types";
import { AppError } from "@/lib/utils/errors";

const DEFAULT_RETRIEVAL: RetrievalConfig = {
  mode: "dense",
  topK: 5,
  similarityThreshold: 0.2,
  enforcePermissions: false,
  denseWeight: 0.7,
  keywordWeight: 0.3,
};

function buildMetrics(options: {
  executionMode: "rag" | "full-context";
  documentIds: string[];
  documentTitles: string[];
  chunkCount: number;
  contextTokenEstimate: number;
  promptConstructionLatencyMs: number;
  promptTokenEstimate: number;
  completionTokenEstimate: number;
  model: string;
}): ContextMetrics {
  const cost = estimateGenerationCost({
    promptTokens: options.promptTokenEstimate,
    completionTokens: options.completionTokenEstimate,
    model: options.model,
  });

  return {
    executionMode: options.executionMode,
    documentCount: options.documentIds.length,
    documentIds: options.documentIds,
    documentTitles: options.documentTitles,
    chunkCount: options.chunkCount,
    contextTokenEstimate: options.contextTokenEstimate,
    promptConstructionLatencyMs: options.promptConstructionLatencyMs,
    promptTokenEstimate: options.promptTokenEstimate,
    completionTokenEstimate: options.completionTokenEstimate,
    inputCostUsd: cost.inputCostUsd,
    outputCostUsd: cost.outputCostUsd,
    estimatedCostUsd: cost.totalCostUsd,
    pricingModel: cost.pricing.model,
    inputPer1M: cost.pricing.inputPer1M,
    outputPer1M: cost.pricing.outputPer1M,
  };
}

export async function runGeneration(options: {
  query: string;
  mode: GenerationMode;
  knowledgeBaseId?: string | null;
  documentId?: string | null;
  documentIds?: string[] | null;
  userId?: string | null;
  model?: string;
  labType?: LabType;
  retrieval?: Partial<RetrievalConfig>;
}) {
  const store = getStore();
  const provider = getAiProvider();
  const labType = options.labType ?? "llm-vs-rag";
  const totalStarted = Date.now();
  const modelName = options.model ?? provider.generationModel;

  const user = options.userId ? await store.getUser(options.userId) : null;
  if (options.userId && !user) {
    throw new AppError(
      "USER_NOT_FOUND",
      "Selected user identity was not found",
      400,
    );
  }

  let retrievalLatencyMs = 0;
  let promptConstructionLatencyMs = 0;
  let finalResults: RetrievalResult[] = [];
  let candidates: RetrievalResult[] = [];
  let retrievalConfig: TraceExperimentConfig | null = null;
  let metrics: ContextMetrics | null = null;

  if (options.mode === "rag") {
    if (!options.knowledgeBaseId) {
      throw new AppError(
        "KNOWLEDGE_BASE_REQUIRED",
        "RAG mode requires a knowledge base",
        400,
      );
    }

    const baseConfig: RetrievalConfig = {
      ...DEFAULT_RETRIEVAL,
      ...options.retrieval,
      metadataFilters: {
        ...DEFAULT_RETRIEVAL.metadataFilters,
        ...options.retrieval?.metadataFilters,
      },
    };

    const execution = await retrieve({
      knowledgeBaseId: options.knowledgeBaseId,
      query: options.query,
      config: baseConfig,
      user,
    });
    retrievalLatencyMs = execution.latencyMs;
    finalResults = execution.finalResults;
    candidates = execution.candidates;
    retrievalConfig = { ...baseConfig, kind: "rag" };
  }

  let prompt: PromptParts;
  let citations: Citation[] = [];
  let cagDocumentIds: string[] = [];
  let cagDocumentTitles: string[] = [];
  let contextTokenEstimate = 0;

  const promptStarted = Date.now();
  if (options.mode === "no-context") {
    prompt = buildNoContextPrompt(options.query);
    promptConstructionLatencyMs = Date.now() - promptStarted;
  } else if (options.mode === "full-context") {
    const selectedIds = [
      ...new Set(
        [
          ...(options.documentIds ?? []),
          ...(options.documentId ? [options.documentId] : []),
        ].filter(Boolean),
      ),
    ] as string[];

    if (selectedIds.length === 0) {
      throw new AppError(
        "DOCUMENT_REQUIRED",
        "Full-context / CAG mode requires at least one document",
        400,
      );
    }

    const documents = await Promise.all(
      selectedIds.map(async (id) => {
        const document = await store.getDocument(id);
        if (!document?.extracted_text) {
          throw new AppError(
            "DOCUMENT_TEXT_MISSING",
            `Document text is not available for full-context mode (${id})`,
            400,
          );
        }
        return document;
      }),
    );

    const cagPrompt = buildCagPrompt({
      question: options.query,
      documents: documents.map((document) => ({
        id: document.id,
        title: document.title,
        text: document.extracted_text ?? "",
      })),
    });
    prompt = cagPrompt;
    cagDocumentIds = cagPrompt.documentIds;
    cagDocumentTitles = cagPrompt.documentTitles;
    contextTokenEstimate = cagPrompt.contextTokenEstimate;
    promptConstructionLatencyMs = Date.now() - promptStarted;
  } else {
    const ragPrompt = buildRagPrompt(options.query, finalResults);
    prompt = ragPrompt;
    citations = ragPrompt.citations;
    contextTokenEstimate = estimateTokens(ragPrompt.evidence);
    promptConstructionLatencyMs = Date.now() - promptStarted;
  }

  const generation = await generateFromPrompt({
    prompt,
    model: modelName,
    citations,
  });

  if (options.mode === "rag") {
    const documentIds = [
      ...new Set(finalResults.map((result) => result.documentId)),
    ];
    const documentTitles = [
      ...new Set(finalResults.map((result) => result.documentTitle)),
    ];
    metrics = buildMetrics({
      executionMode: "rag",
      documentIds,
      documentTitles,
      chunkCount: finalResults.length,
      contextTokenEstimate,
      promptConstructionLatencyMs,
      promptTokenEstimate: generation.promptTokenEstimate,
      completionTokenEstimate: generation.completionTokenEstimate,
      model: generation.model,
    });
    retrievalConfig = {
      ...(retrievalConfig as RetrievalConfig),
      kind: "rag",
      metrics,
    };
  } else if (options.mode === "full-context") {
    metrics = buildMetrics({
      executionMode: "full-context",
      documentIds: cagDocumentIds,
      documentTitles: cagDocumentTitles,
      chunkCount: 0,
      contextTokenEstimate,
      promptConstructionLatencyMs,
      promptTokenEstimate: generation.promptTokenEstimate,
      completionTokenEstimate: generation.completionTokenEstimate,
      model: generation.model,
    });
    retrievalConfig = {
      kind: "cag",
      documentIds: cagDocumentIds,
      documentTitles: cagDocumentTitles,
      documentCount: cagDocumentIds.length,
      contextTokenEstimate,
      metrics,
    };
  }

  const groundingStatus =
    options.mode === "rag"
      ? finalResults.length > 0
        ? "grounded"
        : "insufficient_evidence"
      : options.mode;

  const trace = await persistTrace({
    knowledgeBaseId: options.knowledgeBaseId,
    userId: options.userId,
    labType,
    query: options.query,
    mode: options.mode,
    retrievalConfig,
    promptTemplate: options.mode,
    systemPrompt: prompt.system,
    evidencePrompt: prompt.evidence,
    userPrompt: prompt.user,
    retrievedChunkCount:
      options.mode === "full-context"
        ? cagDocumentIds.length
        : finalResults.length,
    promptTokenEstimate: generation.promptTokenEstimate,
    completionTokenEstimate: generation.completionTokenEstimate,
    retrievalLatencyMs,
    generationLatencyMs: generation.latencyMs,
    totalLatencyMs: Date.now() - totalStarted,
    model: generation.model,
    response: generation.response,
    error: generation.error ?? null,
    citations: generation.citations,
    groundingStatus,
    retrievalResults: finalResults,
    candidateResults: candidates,
  });

  return {
    ...generation,
    traceId: trace.id,
    retrieval: {
      latencyMs: retrievalLatencyMs,
      finalResults,
      candidates,
      config: retrievalConfig,
    },
    groundingStatus,
    metrics,
    promptConstructionLatencyMs,
    contextTokenEstimate,
    documentCount:
      options.mode === "full-context"
        ? cagDocumentIds.length
        : new Set(finalResults.map((result) => result.documentId)).size,
    chunkCount: finalResults.length,
  };
}

export async function runCompare(options: {
  knowledgeBaseId: string;
  query: string;
  userId?: string | null;
  model?: string;
  labType?: LabType;
  retrieval?: Partial<RetrievalConfig>;
}) {
  const [vanilla, rag] = await Promise.all([
    runGeneration({
      query: options.query,
      mode: "no-context",
      knowledgeBaseId: options.knowledgeBaseId,
      userId: options.userId,
      model: options.model,
      labType: options.labType ?? "llm-vs-rag",
    }),
    runGeneration({
      query: options.query,
      mode: "rag",
      knowledgeBaseId: options.knowledgeBaseId,
      userId: options.userId,
      model: options.model,
      labType: options.labType ?? "llm-vs-rag",
      retrieval: options.retrieval,
    }),
  ]);

  return { vanilla, rag };
}

export async function runCagVsRagCompare(options: {
  knowledgeBaseId: string;
  query: string;
  documentIds: string[];
  userId?: string | null;
  model?: string;
  retrieval?: Partial<RetrievalConfig>;
}) {
  if (options.documentIds.length === 0) {
    throw new AppError(
      "DOCUMENT_REQUIRED",
      "Select at least one document for the CAG side",
      400,
    );
  }

  const [rag, cag] = await Promise.all([
    runGeneration({
      query: options.query,
      mode: "rag",
      knowledgeBaseId: options.knowledgeBaseId,
      userId: options.userId,
      model: options.model,
      labType: "cag-vs-rag",
      retrieval: options.retrieval,
    }),
    runGeneration({
      query: options.query,
      mode: "full-context",
      knowledgeBaseId: options.knowledgeBaseId,
      documentIds: options.documentIds,
      userId: options.userId,
      model: options.model,
      labType: "cag-vs-rag",
    }),
  ]);

  return { rag, cag };
}
