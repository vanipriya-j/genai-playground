import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function RetrievalLabPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-fade-up">
      <Badge>Milestone 2</Badge>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        Retrieval Engineering
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Coming next</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[var(--muted)]">
          Dense, keyword, and hybrid retrieval controls, metadata filters,
          permission toggles, candidate vs final evidence views, and A/B query
          comparison will ship after Milestone 1 is green.
        </CardContent>
      </Card>
    </div>
  );
}
