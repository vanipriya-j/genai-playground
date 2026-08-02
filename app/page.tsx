import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const PIPELINE = [
  "Document",
  "Extraction",
  "Chunking",
  "Embeddings",
  "Vector storage",
  "Query embedding",
  "Retrieval",
  "Metadata filtering",
  "Prompt construction",
  "Model generation",
  "Citations",
  "Trace",
];

const LABS = [
  {
    href: "/labs/llm-vs-rag",
    title: "Lab 1: Vanilla LLM vs RAG",
    status: "Ready",
    detail: "Side-by-side no-context and retrieval-grounded answers with traces.",
  },
  {
    href: "/labs/retrieval",
    title: "Lab 2: Retrieval Engineering",
    status: "Ready",
    detail:
      "Dense, keyword, hybrid modes, metadata filters, candidate vs final evidence, and A/B retrieval.",
  },
  {
    href: "/labs/cag-vs-rag",
    title: "Lab 3: Context Engineering (RAG vs CAG)",
    status: "Ready",
    detail:
      "Same question and documents; compare retrieved chunks vs full context injection, tokens, cost, and latency.",
  },
  {
    href: "/labs/permissions",
    title: "Lab 4: Permission-aware RAG",
    status: "Next",
    detail: "Enforce team, role, and clearance filters before generation.",
  },
];

export default function OverviewPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-fade-up">
      <section className="space-y-3">
        <Badge>Milestone 1</Badge>
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight md:text-4xl">
          GenAI Systems Lab
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted)] md:text-base">
          A functional engineering playground for uploading documents, generating
          embeddings, running real retrieval, inspecting chunks, comparing
          no-context generation with RAG, and observing latency and traces.
        </p>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Visible pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {PIPELINE.map((step, index) => (
              <div key={step} className="flex items-center gap-2">
                <span className="rounded-md border border-[var(--border)] bg-[var(--panel-elevated)] px-2 py-1 text-xs">
                  {step}
                </span>
                {index < PIPELINE.length - 1 ? (
                  <span className="animate-pulse-line text-[var(--accent)]">→</span>
                ) : null}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {LABS.map((lab) => (
          <Link key={lab.href} href={lab.href} className="block transition hover:-translate-y-0.5">
            <Card className="h-full">
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle>{lab.title}</CardTitle>
                <Badge>{lab.status}</Badge>
              </CardHeader>
              <CardContent className="text-sm text-[var(--muted)]">
                {lab.detail}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
