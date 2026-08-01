import { generateFromPrompt } from "@/lib/ai/generation";
import { getAiProvider } from "@/lib/ai/provider";
import { buildFullContextPrompt } from "@/lib/prompts/full-context";
import { buildNoContextPrompt } from "@/lib/prompts/no-context";
import { buildRagPrompt } from "@/lib/prompts/rag";
import { retrieve } from "@/lib/retrieval/retrieve";
import { getStore } from "@/lib/store";
import { persistTrace } from "@/lib/traces/create-trace";
import type {
  Citation,
  GenerationMode,
  LabType,
  PromptParts,
  RetrievalConfig,
  RetrievalResult,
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

export async function runGeneration(options: {
  query: string;
  mode: GenerationMode;
  knowledgeBaseId?: string | null;
  documentId?: string | null;
  userId?: string | null;
  model?: string;
  labType?: LabType;
  retrieval?: Partial<RetrievalConfig>;
}) {
  const store = getStore();
  const provider = getAiProvider();
  const labType = options.labType ?? "llm-vs-rag";
  const totalStarted = Date.now();

  const user = options.userId ? await store.getUser(options.userId) : null;
  if (options.userId && !user) {
    throw new AppError(
      "USER_NOT_FOUND",
      "Selected user identity was not found",
      400,
    );
  }

  let retrievalLatencyMs = 0;
  let finalResults: RetrievalResult[] = [];
  let candidates: RetrievalResult[] = [];
  let retrievalConfig: RetrievalConfig | null = null;

  if (options.mode === "rag") {
    if (!options.knowledgeBaseId) {
      throw new AppError(
        "KNOWLEDGE_BASE_REQUIRED",
        "RAG mode requires a knowledge base",
        400,
      );
    }

    retrievalConfig = {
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
      config: retrievalConfig,
      user,
    });
    retrievalLatencyMs = execution.latencyMs;
    finalResults = execution.finalResults;
    candidates = execution.candidates;
  }

  let prompt: PromptParts;
  let citations: Citation[] = [];

  if (options.mode === "no-context") {
    prompt = buildNoContextPrompt(options.query);
  } else if (options.mode === "full-context") {
    if (!options.documentId) {
      throw new AppError(
        "DOCUMENT_REQUIRED",
        "Full-context mode requires a document",
        400,
      );
    }
    const document = await store.getDocument(options.documentId);
    if (!document?.extracted_text) {
      throw new AppError(
        "DOCUMENT_TEXT_MISSING",
        "Document text is not available for full-context mode",
        400,
      );
    }
    prompt = buildFullContextPrompt({
      question: options.query,
      documentTitle: document.title,
      documentText: document.extracted_text,
    });
  } else {
    const ragPrompt = buildRagPrompt(options.query, finalResults);
    prompt = ragPrompt;
    citations = ragPrompt.citations;
  }

  const generation = await generateFromPrompt({
    prompt,
    model: options.model ?? provider.generationModel,
    citations,
  });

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
    retrievedChunkCount: finalResults.length,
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
