import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/request";
import { getStore } from "@/lib/store";
import { AppError, toErrorResponse } from "@/lib/utils/errors";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    enforceRateLimit(request, "traces:get");
    const { id } = await context.params;
    const store = getStore();
    const trace = await store.getTrace(id);
    if (!trace) {
      throw new AppError("TRACE_NOT_FOUND", "Query trace not found", 404);
    }
    const retrievalResults = await store.listRetrievalResults(id);
    return NextResponse.json({ trace, retrievalResults });
  } catch (error) {
    return toErrorResponse(error);
  }
}
