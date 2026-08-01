import { UploadIngestPanel } from "@/components/knowledge-base/upload-ingest-panel";
import { Badge } from "@/components/ui/badge";

export default function KnowledgeBasesPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <section className="space-y-2">
        <Badge>Ingestion</Badge>
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
          Knowledge Bases
        </h1>
        <p className="max-w-3xl text-sm text-[var(--muted)]">
          Create a knowledge base, upload Markdown/text sources, preview
          extraction, configure paragraph-aware chunking, generate embeddings
          server-side, and store vectors for dense retrieval.
        </p>
      </section>
      <UploadIngestPanel />
    </div>
  );
}
