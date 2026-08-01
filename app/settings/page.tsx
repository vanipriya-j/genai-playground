import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-fade-up">
      <Badge>Configuration</Badge>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        Settings
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Environment-driven providers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-[var(--muted)]">
          <p>
            Generation and embedding models are selected through environment
            variables. Service-role credentials never ship to the browser.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <code>OPENAI_API_KEY</code>, <code>GENERATION_MODEL</code>,{" "}
              <code>EMBEDDING_MODEL</code>
            </li>
            <li>
              <code>SUPABASE_URL</code>, <code>SUPABASE_SERVICE_ROLE_KEY</code>
            </li>
            <li>
              <code>DATA_STORE=memory|supabase</code> and{" "}
              <code>AI_PROVIDER=mock|openai</code>
            </li>
          </ul>
          <p>
            Without credentials the app runs locally with a memory store and
            deterministic mock models so learners can exercise the full pipeline.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
