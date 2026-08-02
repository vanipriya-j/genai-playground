import { z } from "zod";

const envSchema = z.object({
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().url().optional(),
  GENERATION_MODEL: z.string().default("gpt-4o-mini"),
  EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().default(1536),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  DATA_STORE: z.enum(["auto", "memory", "supabase"]).default("auto"),
  AI_PROVIDER: z.enum(["auto", "openai", "mock"]).default("auto"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5_000_000),
  FULL_CONTEXT_TOKEN_LIMIT: z.coerce.number().int().positive().default(100_000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(60),
  // Configurable USD pricing per 1M tokens (defaults approximate gpt-4o-mini list pricing).
  MODEL_INPUT_COST_PER_1M_TOKENS: z.coerce.number().nonnegative().default(0.15),
  MODEL_OUTPUT_COST_PER_1M_TOKENS: z.coerce.number().nonnegative().default(0.6),
});

export type AppConfig = z.infer<typeof envSchema> & {
  hasSupabase: boolean;
  hasOpenAI: boolean;
  storeMode: "memory" | "supabase";
  aiProvider: "openai" | "mock";
};

let cached: AppConfig | null = null;

function trimEnv(value: string | undefined): string | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function getConfig(): AppConfig {
  if (cached) return cached;

  const parsed = envSchema.parse({
    OPENAI_API_KEY: trimEnv(process.env.OPENAI_API_KEY),
    OPENAI_BASE_URL: trimEnv(process.env.OPENAI_BASE_URL),
    GENERATION_MODEL: trimEnv(process.env.GENERATION_MODEL),
    EMBEDDING_MODEL: trimEnv(process.env.EMBEDDING_MODEL),
    EMBEDDING_DIMENSIONS: trimEnv(process.env.EMBEDDING_DIMENSIONS),
    SUPABASE_URL: trimEnv(process.env.SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: trimEnv(process.env.SUPABASE_SERVICE_ROLE_KEY),
    NEXT_PUBLIC_SUPABASE_URL: trimEnv(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: trimEnv(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
    DATA_STORE: trimEnv(process.env.DATA_STORE),
    AI_PROVIDER: trimEnv(process.env.AI_PROVIDER),
    MAX_UPLOAD_BYTES: trimEnv(process.env.MAX_UPLOAD_BYTES),
    FULL_CONTEXT_TOKEN_LIMIT: trimEnv(process.env.FULL_CONTEXT_TOKEN_LIMIT),
    RATE_LIMIT_WINDOW_MS: trimEnv(process.env.RATE_LIMIT_WINDOW_MS),
    RATE_LIMIT_MAX_REQUESTS: trimEnv(process.env.RATE_LIMIT_MAX_REQUESTS),
    MODEL_INPUT_COST_PER_1M_TOKENS: trimEnv(
      process.env.MODEL_INPUT_COST_PER_1M_TOKENS,
    ),
    MODEL_OUTPUT_COST_PER_1M_TOKENS: trimEnv(
      process.env.MODEL_OUTPUT_COST_PER_1M_TOKENS,
    ),
  });

  const hasSupabase = Boolean(
    parsed.SUPABASE_URL && parsed.SUPABASE_SERVICE_ROLE_KEY,
  );
  const hasOpenAI = Boolean(parsed.OPENAI_API_KEY);

  const storeMode =
    parsed.DATA_STORE === "memory"
      ? "memory"
      : parsed.DATA_STORE === "supabase"
        ? "supabase"
        : hasSupabase
          ? "supabase"
          : "memory";

  const aiProvider =
    parsed.AI_PROVIDER === "mock"
      ? "mock"
      : parsed.AI_PROVIDER === "openai"
        ? "openai"
        : hasOpenAI
          ? "openai"
          : "mock";

  if (storeMode === "supabase" && !hasSupabase) {
    throw new Error(
      "DATA_STORE=supabase requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY",
    );
  }

  if (aiProvider === "openai" && !hasOpenAI) {
    throw new Error("AI_PROVIDER=openai requires OPENAI_API_KEY");
  }

  cached = {
    ...parsed,
    hasSupabase,
    hasOpenAI,
    storeMode,
    aiProvider,
  };

  return cached;
}

export function resetConfigCache(): void {
  cached = null;
}
