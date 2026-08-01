import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/request";
import { getStore } from "@/lib/store";
import { AppError, toErrorResponse } from "@/lib/utils/errors";
import { z } from "zod";

const querySchema = z.object({
  knowledgeBaseId: z.string().uuid(),
});

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, "documents:list");
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.parse({
      knowledgeBaseId: searchParams.get("knowledgeBaseId"),
    });

    const store = getStore();
    const knowledgeBase = await store.getKnowledgeBase(parsed.knowledgeBaseId);
    if (!knowledgeBase) {
      throw new AppError(
        "KNOWLEDGE_BASE_NOT_FOUND",
        "Knowledge base not found",
        404,
      );
    }

    const documents = await store.listDocuments(parsed.knowledgeBaseId);
    return NextResponse.json({ documents });
  } catch (error) {
    return toErrorResponse(error);
  }
}
