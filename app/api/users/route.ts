import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/request";
import { getStore } from "@/lib/store";
import { toErrorResponse } from "@/lib/utils/errors";

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, "users:list");
    const store = getStore();
    const users = await store.listUsers();
    return NextResponse.json({ users });
  } catch (error) {
    return toErrorResponse(error);
  }
}
