import { NextResponse } from "next/server";
import { enforceRateLimit, parseJson } from "@/lib/api/request";
import { runCagVsRagCompare } from "@/lib/services/generate";
import { toErrorResponse } from "@/lib/utils/errors";
import { cagVsRagSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "cag-vs-rag");
    const body = await parseJson(request);
    const input = cagVsRagSchema.parse(body);

    const result = await runCagVsRagCompare({
      knowledgeBaseId: input.knowledgeBaseId,
      query: input.query,
      documentIds: input.documentIds,
      userId: input.userId,
      model: input.model,
      retrieval: input.retrieval,
    });

    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
