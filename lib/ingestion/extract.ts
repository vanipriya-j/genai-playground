import { AppError } from "@/lib/utils/errors";

const TEXT_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "application/json",
  "text/csv",
  "application/csv",
]);

const EXTENSION_TYPE: Record<string, string> = {
  txt: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  json: "application/json",
  csv: "text/csv",
  pdf: "application/pdf",
};

export function resolveFileType(
  fileName: string,
  mimeType?: string | null,
): string {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (mimeType && mimeType !== "application/octet-stream") {
    if (
      mimeType === "text/markdown" ||
      EXTENSION_TYPE[extension] === "text/markdown"
    ) {
      return "text/markdown";
    }
    if (TEXT_TYPES.has(mimeType) || mimeType === "application/pdf") {
      return mimeType === "application/csv" ? "text/csv" : mimeType;
    }
  }
  return EXTENSION_TYPE[extension] ?? mimeType ?? "application/octet-stream";
}

export function isSupportedFileType(fileType: string): boolean {
  return TEXT_TYPES.has(fileType) || fileType === "application/pdf";
}

export async function extractTextFromBuffer(options: {
  buffer: Buffer;
  fileName: string;
  mimeType?: string | null;
}): Promise<{ text: string; fileType: string }> {
  const fileType = resolveFileType(options.fileName, options.mimeType);

  if (!isSupportedFileType(fileType)) {
    throw new AppError(
      "UNSUPPORTED_FILE_TYPE",
      "Supported file types are TXT, Markdown, JSON, CSV, and PDF",
      400,
      { fileType },
    );
  }

  if (fileType === "application/pdf") {
    return {
      text: await extractPdfText(options.buffer),
      fileType,
    };
  }

  const text = options.buffer.toString("utf8").trim();
  if (!text) {
    throw new AppError(
      "EMPTY_DOCUMENT",
      "The uploaded file did not contain extractable text",
      400,
    );
  }

  return { text, fileType };
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    // Lazy-load so Markdown/TXT uploads do not pull pdf-parse into the route bundle.
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    const text = (result.text ?? "").trim();

    if (!text) {
      throw new AppError(
        "SCANNED_PDF_UNSUPPORTED",
        "This PDF has no extractable text. Scanned PDFs are not yet supported (OCR is planned for a later version).",
        422,
      );
    }

    return text;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      "PDF_EXTRACTION_FAILED",
      "Failed to extract text from PDF",
      400,
      {
        reason: error instanceof Error ? error.message : "unknown",
      },
    );
  }
}
