import { NextResponse } from "next/server";
import { enforceRateLimit, parseJson } from "@/lib/api/request";
import { runGeneration } from "@/lib/services/generate";
import { toErrorResponse } from "@/lib/utils/errors";
import { generateSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "generate");
    const body = await parseJson(request);
    const input = generateSchema.parse(body);

    const result = await runGeneration({
      query: input.query,
      mode: input.mode,
      knowledgeBaseId: input.knowledgeBaseId,
      documentId: input.documentId,
      documentIds: input.documentIds,
      userId: input.userId,
      model: input.model,
      labType: input.labType,
      retrieval: input.retrieval,
    });

    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
