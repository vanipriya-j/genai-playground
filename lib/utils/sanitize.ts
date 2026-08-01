export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? "upload.bin";
  const cleaned = base
    .replace(/[^\w.\-()+\s]/g, "_")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 180);

  return cleaned.length > 0 ? cleaned : "upload.bin";
}

export function buildStoragePath(
  knowledgeBaseId: string,
  fileName: string,
): string {
  const safeName = sanitizeFileName(fileName);
  const stamp = Date.now();
  return `knowledge-bases/${knowledgeBaseId}/${stamp}-${safeName}`;
}
