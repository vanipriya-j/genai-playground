import { NextResponse } from "next/server";
import { enforceRateLimit, parseJson } from "@/lib/api/request";
import { runCompare } from "@/lib/services/generate";
import { toErrorResponse } from "@/lib/utils/errors";
import { compareSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "compare");
    const body = await parseJson(request);
    const input = compareSchema.parse(body);

    const result = await runCompare({
      knowledgeBaseId: input.knowledgeBaseId,
      query: input.query,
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
