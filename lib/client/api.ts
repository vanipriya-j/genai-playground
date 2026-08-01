export class ClientApiError extends Error {
  code: string;
  details?: unknown;
  status: number;

  constructor(
    code: string,
    message: string,
    details?: unknown,
    status = 500,
  ) {
    super(message);
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

export async function apiFetch<T>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch {
    throw new ClientApiError(
      "NETWORK_ERROR",
      "Network error talking to the API. Check that the site is online.",
      undefined,
      0,
    );
  }

  const rawText = await response.text();
  let data: unknown = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText) as unknown;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errorBody = data as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;

    const fallback = rawText
      ? `HTTP ${response.status}: ${rawText.slice(0, 180)}`
      : `HTTP ${response.status}: Request failed`;

    throw new ClientApiError(
      errorBody?.error?.code ?? "REQUEST_FAILED",
      errorBody?.error?.message ?? fallback,
      errorBody?.error?.details,
      response.status,
    );
  }

  return data as T;
}
