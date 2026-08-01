import { getConfig } from "@/lib/config";
import { AppError } from "@/lib/utils/errors";
import { checkRateLimit } from "@/lib/utils/throttle";

export async function parseJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("INVALID_JSON", "Request body must be valid JSON", 400);
  }
}

export function enforceRateLimit(request: Request, routeKey: string): void {
  const config = getConfig();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "anonymous";

  const result = checkRateLimit({
    key: `${routeKey}:${ip}`,
    limit: config.RATE_LIMIT_MAX_REQUESTS,
    windowMs: config.RATE_LIMIT_WINDOW_MS,
  });

  if (!result.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      "Too many requests. Please retry shortly.",
      429,
      { resetAt: result.resetAt },
    );
  }
}
