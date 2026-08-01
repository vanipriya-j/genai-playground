import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/request";
import { getStore } from "@/lib/store";
import { toErrorResponse } from "@/lib/utils/errors";

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, "traces:list");
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") ?? "50");
    const store = getStore();
    const traces = await store.listTraces(
      Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 200) : 50,
    );
    return NextResponse.json({ traces });
  } catch (error) {
    return toErrorResponse(error);
  }
}
