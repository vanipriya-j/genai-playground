import { NextResponse } from "next/server";
import { getConfig, resetConfigCache } from "@/lib/config";
import { getStore } from "@/lib/store";
import { GSL_STORAGE_BUCKET, GSL_TABLES } from "@/lib/supabase/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  resetConfigCache();

  try {
    const config = getConfig();
    const store = getStore();

    let knowledgeBaseCount: number | null = null;
    let storeError: string | null = null;
    try {
      const knowledgeBases = await store.listKnowledgeBases();
      knowledgeBaseCount = knowledgeBases.length;
    } catch (error) {
      storeError = error instanceof Error ? error.message : "store probe failed";
    }

    return NextResponse.json({
      ok: !storeError,
      storeMode: config.storeMode,
      aiProvider: config.aiProvider,
      hasSupabase: config.hasSupabase,
      hasOpenAI: config.hasOpenAI,
      generationModel: config.GENERATION_MODEL,
      embeddingModel: config.EMBEDDING_MODEL,
      tables: GSL_TABLES,
      storageBucket: GSL_STORAGE_BUCKET,
      knowledgeBaseCount,
      storeError,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "health check failed",
      },
      { status: 500 },
    );
  }
}
