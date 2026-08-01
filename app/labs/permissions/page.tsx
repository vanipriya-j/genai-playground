import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PermissionsLabPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-fade-up">
      <Badge>Milestone 4</Badge>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        Permission-aware RAG
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Coming next</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[var(--muted)]">
          Identity-aware filtering will remove unauthorised chunks before prompt
          construction. Rejected content will not be exposed to unauthorised
          users.
        </CardContent>
      </Card>
    </div>
  );
}
