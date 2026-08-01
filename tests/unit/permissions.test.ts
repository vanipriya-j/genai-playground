import { describe, expect, it } from "vitest";
import { evaluateDocumentPermission } from "@/lib/retrieval/permissions";
import type { DocumentPermission, DocumentRecord, UserRecord } from "@/types";

const baseDoc: DocumentRecord = {
  id: "doc-1",
  knowledge_base_id: "kb",
  title: "Finance Policy",
  file_name: "finance.md",
  file_type: "text/markdown",
  storage_path: "x",
  status: "active",
  version: 1,
  team: "finance",
  classification: "restricted",
  environment: "production",
  effective_date: null,
  extracted_text: "secret",
  chunk_config: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const meera: UserRecord = {
  id: "u1",
  name: "Meera",
  email: "meera@example.com",
  team: "finance",
  role: "Finance Manager",
  clearance_level: 2,
  created_at: new Date().toISOString(),
};

const anita: UserRecord = {
  id: "u2",
  name: "Anita",
  email: "anita@example.com",
  team: "devops",
  role: "DevOps Engineer",
  clearance_level: 3,
  created_at: new Date().toISOString(),
};

describe("permission checks", () => {
  it("allows matching team with sufficient clearance", () => {
    const permissions: DocumentPermission[] = [
      {
        id: "p1",
        document_id: "doc-1",
        team: "finance",
        role: null,
        minimum_clearance_level: 2,
        can_read: true,
        created_at: new Date().toISOString(),
      },
    ];

    expect(
      evaluateDocumentPermission({
        document: baseDoc,
        user: meera,
        permissions,
      }).allowed,
    ).toBe(true);
  });

  it("rejects team mismatch", () => {
    const permissions: DocumentPermission[] = [
      {
        id: "p1",
        document_id: "doc-1",
        team: "finance",
        role: null,
        minimum_clearance_level: 1,
        can_read: true,
        created_at: new Date().toISOString(),
      },
    ];

    const decision = evaluateDocumentPermission({
      document: baseDoc,
      user: anita,
      permissions,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toMatch(/team mismatch/);
  });
});
