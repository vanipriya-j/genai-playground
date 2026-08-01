import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function CagVsRagPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-fade-up">
      <Badge>Milestone 3</Badge>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        Full-context generation vs RAG
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Coming next</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[var(--muted)]">
          Full-context generation (also called context-augmented generation)
          will be compared with no-context and RAG modes, including token-limit
          guards. This is not semantic caching.
        </CardContent>
      </Card>
    </div>
  );
}
