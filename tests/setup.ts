import { beforeEach } from "vitest";
import { resetConfigCache } from "@/lib/config";
import { getMemoryStore } from "@/lib/store/memory-store";
import { resetRateLimits } from "@/lib/utils/throttle";

beforeEach(async () => {
  process.env.DATA_STORE = "memory";
  process.env.AI_PROVIDER = "mock";
  process.env.GENERATION_MODEL = "mock-generation";
  process.env.EMBEDDING_MODEL = "mock-embedding";
  process.env.EMBEDDING_DIMENSIONS = "64";
  resetConfigCache();
  resetRateLimits();
  await getMemoryStore().reset();
});
