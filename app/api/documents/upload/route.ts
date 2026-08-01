import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/request";
import { getConfig } from "@/lib/config";
import {
  extractTextFromBuffer,
  isSupportedFileType,
  resolveFileType,
} from "@/lib/ingestion/extract";
import { getStore } from "@/lib/store";
import { AppError, toErrorResponse } from "@/lib/utils/errors";
import { buildStoragePath, sanitizeFileName } from "@/lib/utils/sanitize";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uploadFieldsSchema = z.object({
  knowledgeBaseId: z.string().uuid(),
  title: z.string().trim().min(1).max(200).optional(),
  team: z.string().trim().min(1).max(80).optional().nullable(),
  classification: z
    .enum(["public", "internal", "confidential", "restricted"])
    .optional(),
  environment: z.string().trim().min(1).max(80).optional().nullable(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  version: z.coerce.number().int().min(1).max(10_000).optional(),
});

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, "documents:upload");
    const config = getConfig();
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      throw new AppError("FILE_REQUIRED", "A file upload is required", 400);
    }

    if (file.size <= 0) {
      throw new AppError("EMPTY_FILE", "Uploaded file is empty", 400);
    }

    if (file.size > config.MAX_UPLOAD_BYTES) {
      throw new AppError(
        "FILE_TOO_LARGE",
        `File exceeds the ${config.MAX_UPLOAD_BYTES} byte upload limit`,
        413,
      );
    }

    const fields = uploadFieldsSchema.parse({
      knowledgeBaseId: form.get("knowledgeBaseId"),
      title: form.get("title") || undefined,
      team: form.get("team") || undefined,
      classification: form.get("classification") || undefined,
      environment: form.get("environment") || undefined,
      status: form.get("status") || undefined,
      version: form.get("version") || undefined,
    });

    const store = getStore();
    const knowledgeBase = await store.getKnowledgeBase(fields.knowledgeBaseId);
    if (!knowledgeBase) {
      throw new AppError(
        "KNOWLEDGE_BASE_NOT_FOUND",
        "Knowledge base not found",
        404,
      );
    }

    const safeName = sanitizeFileName(file.name);
    const fileType = resolveFileType(safeName, file.type);
    if (!isSupportedFileType(fileType)) {
      throw new AppError(
        "UNSUPPORTED_FILE_TYPE",
        "Supported file types are TXT, Markdown, JSON, CSV, and PDF",
        400,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const extracted = await extractTextFromBuffer({
      buffer,
      fileName: safeName,
      mimeType: fileType,
    });

    const storagePath = buildStoragePath(fields.knowledgeBaseId, safeName);
    await store.saveFile(storagePath, buffer, extracted.fileType);

    const document = await store.createDocument({
      knowledge_base_id: fields.knowledgeBaseId,
      title: fields.title ?? safeName.replace(/\.[^.]+$/, ""),
      file_name: safeName,
      file_type: extracted.fileType,
      storage_path: storagePath,
      status: fields.status,
      version: fields.version,
      team: fields.team,
      classification: fields.classification,
      environment: fields.environment,
      extracted_text: extracted.text,
    });

    return NextResponse.json(
      {
        document,
        extractedTextPreview: extracted.text.slice(0, 4000),
        extractedTextLength: extracted.text.length,
      },
      { status: 201 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
