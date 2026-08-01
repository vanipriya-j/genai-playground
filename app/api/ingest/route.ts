import { NextResponse } from "next/server";
import { enforceRateLimit, parseJson } from "@/lib/api/request";
import { ingestDocument } from "@/lib/ingestion/ingest";
import { toErrorResponse } from "@/lib/utils/errors";
import { ingestSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "ingest");
    const body = await parseJson(request);
    const input = ingestSchema.parse(body);

    const result = await ingestDocument({
      documentId: input.documentId,
      chunkConfig: input.chunkConfig,
      metadata: {
        title: input.title,
        status: input.status,
        version: input.version,
        team: input.team,
        classification: input.classification,
        environment: input.environment,
        effective_date: input.effectiveDate ?? null,
      },
    });

    return NextResponse.json({
      document: result.document,
      summary: result.summary,
      chunkPreview: result.chunkPreview.map((chunk) => ({
        chunkNumber: chunk.chunkIndex + 1,
        tokenEstimate: chunk.tokenCount,
        text: chunk.content,
        metadata: chunk.metadata,
        sourceDocument: chunk.metadata.sourceDocument,
      })),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
