import { NextResponse } from "next/server";
import { enforceRateLimit, parseJson } from "@/lib/api/request";
import { getStore } from "@/lib/store";
import { toErrorResponse } from "@/lib/utils/errors";
import { knowledgeBaseCreateSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, "knowledge-bases:list");
    const store = getStore();
    const knowledgeBases = await store.listKnowledgeBases();
    return NextResponse.json({ knowledgeBases });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "knowledge-bases:create");
    const body = await parseJson(request);
    const input = knowledgeBaseCreateSchema.parse(body);
    const store = getStore();
    const knowledgeBase = await store.createKnowledgeBase(input);
    return NextResponse.json({ knowledgeBase }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
