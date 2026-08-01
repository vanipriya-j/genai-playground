export class ClientApiError extends Error {
  code: string;
  details?: unknown;

  constructor(code: string, message: string, details?: unknown) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(input, init);
  const data = (await response.json().catch(() => null)) as
    | T
    | { error?: { code?: string; message?: string; details?: unknown } }
    | null;

  if (!response.ok) {
    const errorBody = data as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;
    throw new ClientApiError(
      errorBody?.error?.code ?? "REQUEST_FAILED",
      errorBody?.error?.message ?? "Request failed",
      errorBody?.error?.details,
    );
  }

  return data as T;
}
