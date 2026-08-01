"use client";

import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useLabContext } from "@/components/layout/lab-context";

export function TopControls() {
  const {
    knowledgeBases,
    users,
    knowledgeBaseId,
    setKnowledgeBaseId,
    userId,
    setUserId,
    loadingCatalog,
  } = useLabContext();

  return (
    <div className="flex flex-wrap items-end gap-4 border-b border-[var(--border)] bg-[var(--panel)]/80 px-4 py-3 backdrop-blur">
      <div className="min-w-[220px] flex-1">
        <Label htmlFor="knowledge-base">Knowledge base</Label>
        <Select
          id="knowledge-base"
          value={knowledgeBaseId}
          onChange={(event) => setKnowledgeBaseId(event.target.value)}
          disabled={loadingCatalog || knowledgeBases.length === 0}
        >
          {knowledgeBases.length === 0 ? (
            <option value="">No knowledge bases yet</option>
          ) : (
            knowledgeBases.map((kb) => (
              <option key={kb.id} value={kb.id}>
                {kb.name}
              </option>
            ))
          )}
        </Select>
      </div>
      <div className="min-w-[220px] flex-1">
        <Label htmlFor="user-role">User identity</Label>
        <Select
          id="user-role"
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
          disabled={loadingCatalog || users.length === 0}
        >
          {users.length === 0 ? (
            <option value="">No users seeded</option>
          ) : (
            users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} — {user.role} ({user.team})
              </option>
            ))
          )}
        </Select>
      </div>
    </div>
  );
}
