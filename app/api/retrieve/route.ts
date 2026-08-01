import { NextResponse } from "next/server";
import { enforceRateLimit, parseJson } from "@/lib/api/request";
import { retrieve } from "@/lib/retrieval/retrieve";
import { getStore } from "@/lib/store";
import { persistTrace } from "@/lib/traces/create-trace";
import { AppError, toErrorResponse } from "@/lib/utils/errors";
import { retrieveSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "retrieve");
    const body = await parseJson(request);
    const input = retrieveSchema.parse(body);
    const store = getStore();

    const knowledgeBase = await store.getKnowledgeBase(input.knowledgeBaseId);
    if (!knowledgeBase) {
      throw new AppError(
        "KNOWLEDGE_BASE_NOT_FOUND",
        "Knowledge base not found",
        404,
      );
    }

    const user = input.userId ? await store.getUser(input.userId) : null;
    if (input.userId && !user) {
      throw new AppError("USER_NOT_FOUND", "User identity not found", 400);
    }

    const execution = await retrieve({
      knowledgeBaseId: input.knowledgeBaseId,
      query: input.query,
      config: input.config,
      user,
    });

    const trace = await persistTrace({
      knowledgeBaseId: input.knowledgeBaseId,
      userId: input.userId,
      labType: input.labType,
      query: input.query,
      mode: "rag",
      retrievalConfig: input.config,
      promptTemplate: "retrieval-only",
      retrievedChunkCount: execution.finalResults.length,
      retrievalLatencyMs: execution.latencyMs,
      totalLatencyMs: execution.latencyMs,
      groundingStatus: "retrieval_only",
      retrievalResults: execution.finalResults,
      candidateResults: execution.candidates,
    });

    return NextResponse.json({
      traceId: trace.id,
      stats: execution.stats,
      latencyMs: execution.latencyMs,
      candidates: execution.candidates,
      finalResults: execution.finalResults,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
