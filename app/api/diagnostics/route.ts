import { NextResponse } from "next/server";
import { embedText } from "@/lib/ai/embeddings";
import { getConfig, resetConfigCache } from "@/lib/config";
import { getSupabaseAdmin } from "@/lib/supabase/client";
import { GSL_STORAGE_BUCKET, GSL_TABLES } from "@/lib/supabase/schema";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StepResult = {
  step: string;
  ok: boolean;
  detail?: string;
};

async function runStep(
  step: string,
  fn: () => Promise<string | void>,
): Promise<StepResult> {
  try {
    const detail = await fn();
    return { step, ok: true, detail: detail || "ok" };
  } catch (error) {
    return {
      step,
      ok: false,
      detail: error instanceof Error ? error.message : "unknown error",
    };
  }
}

export async function GET() {
  resetConfigCache();
  const steps: StepResult[] = [];

  let config;
  try {
    config = getConfig();
    steps.push({
      step: "config",
      ok: true,
      detail: `store=${config.storeMode}; ai=${config.aiProvider}; embedModel=${JSON.stringify(config.EMBEDDING_MODEL)}`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        steps: [
          {
            step: "config",
            ok: false,
            detail: error instanceof Error ? error.message : "config failed",
          },
        ],
      },
      { status: 500 },
    );
  }

  steps.push(
    await runStep("list_knowledge_bases", async () => {
      const store = getStore();
      const rows = await store.listKnowledgeBases();
      return `count=${rows.length}`;
    }),
  );

  steps.push(
    await runStep("list_users", async () => {
      const store = getStore();
      const users = await store.listUsers();
      return `count=${users.length}`;
    }),
  );

  if (config.storeMode === "supabase") {
    steps.push(
      await runStep("storage_bucket", async () => {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.storage.listBuckets();
        if (error) throw new Error(error.message);
        const exists = data?.some((bucket) => bucket.name === GSL_STORAGE_BUCKET);
        if (!exists) {
          const created = await supabase.storage.createBucket(GSL_STORAGE_BUCKET, {
            public: false,
          });
          if (created.error) throw new Error(created.error.message);
          return `created ${GSL_STORAGE_BUCKET}`;
        }
        return `exists ${GSL_STORAGE_BUCKET}`;
      }),
    );

    steps.push(
      await runStep("storage_upload", async () => {
        const supabase = getSupabaseAdmin();
        const path = `diagnostics/ping-${Date.now()}.txt`;
        const { error } = await supabase.storage
          .from(GSL_STORAGE_BUCKET)
          .upload(path, Buffer.from("ping"), {
            contentType: "text/plain",
            upsert: true,
          });
        if (error) throw new Error(error.message);
        await supabase.storage.from(GSL_STORAGE_BUCKET).remove([path]);
        return `uploaded+deleted ${path}`;
      }),
    );

    steps.push(
      await runStep("chunk_table_probe", async () => {
        const supabase = getSupabaseAdmin();
        const { error, count } = await supabase
          .from(GSL_TABLES.chunks)
          .select("id", { count: "exact", head: true });
        if (error) throw new Error(error.message);
        return `chunks=${count ?? 0}`;
      }),
    );
  }

  steps.push(
    await runStep("embedding_probe", async () => {
      const vector = await embedText("diagnostic ping");
      return `dims=${vector.length}`;
    }),
  );

  const ok = steps.every((step) => step.ok);
  return NextResponse.json(
    {
      ok,
      tables: GSL_TABLES,
      storageBucket: GSL_STORAGE_BUCKET,
      steps,
    },
    { status: ok ? 200 : 500 },
  );
}
