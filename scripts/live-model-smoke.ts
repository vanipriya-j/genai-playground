/**
 * Optional live-model smoke test.
 * Runs only when RUN_LIVE_MODEL_TESTS=1 and OPENAI_API_KEY is set.
 */
import { generateFromPrompt } from "@/lib/ai/generation";
import { embedText } from "@/lib/ai/embeddings";
import { buildNoContextPrompt } from "@/lib/prompts/no-context";
import { resetConfigCache } from "@/lib/config";

async function main() {
  if (process.env.RUN_LIVE_MODEL_TESTS !== "1") {
    console.log("Skipping live model tests (set RUN_LIVE_MODEL_TESTS=1).");
    return;
  }
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required for live model tests");
  }

  process.env.AI_PROVIDER = "openai";
  resetConfigCache();

  const embedding = await embedText("Incident Commander approves rollback");
  console.log("embedding dimensions", embedding.length);

  const generation = await generateFromPrompt({
    prompt: buildNoContextPrompt("Say ready in one word."),
  });
  console.log("generation", generation.response.slice(0, 200));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
