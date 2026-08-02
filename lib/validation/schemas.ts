import { z } from "zod";

export const knowledgeBaseCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const chunkConfigSchema = z.object({
  chunkSize: z.number().int().min(50).max(4000).default(500),
  chunkOverlap: z.number().int().min(0).max(1000).default(75),
  strategy: z
    .enum(["paragraph", "markdown-heading", "fixed"])
    .default("paragraph"),
});

export const ingestSchema = z.object({
  documentId: z.string().uuid(),
  chunkConfig: chunkConfigSchema.optional(),
  title: z.string().trim().min(1).max(200).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  version: z.number().int().min(1).max(10_000).optional(),
  team: z.string().trim().min(1).max(80).optional().nullable(),
  classification: z
    .enum(["public", "internal", "confidential", "restricted"])
    .optional(),
  environment: z.string().trim().min(1).max(80).optional().nullable(),
  effectiveDate: z.string().datetime().optional().nullable(),
});

export const metadataFiltersSchema = z
  .object({
    team: z.string().trim().min(1).max(80).optional(),
    status: z.enum(["active", "inactive", "archived"]).optional(),
    classification: z
      .enum(["public", "internal", "confidential", "restricted"])
      .optional(),
    environment: z.string().trim().min(1).max(80).optional(),
    documentId: z.string().uuid().optional(),
    minimumVersion: z.number().int().min(1).optional(),
  })
  .default({});

export const retrievalConfigSchema = z.object({
  mode: z.enum(["dense", "keyword", "hybrid"]).default("dense"),
  topK: z.number().int().min(1).max(10).default(5),
  similarityThreshold: z.number().min(0).max(1).default(0.2),
  metadataFilters: metadataFiltersSchema.optional(),
  enforcePermissions: z.boolean().default(false),
  denseWeight: z.number().min(0).max(1).default(0.7),
  keywordWeight: z.number().min(0).max(1).default(0.3),
});

export const retrieveSchema = z.object({
  knowledgeBaseId: z.string().uuid(),
  query: z.string().trim().min(1).max(4000),
  userId: z.string().uuid().optional().nullable(),
  config: retrievalConfigSchema.default({
    mode: "dense",
    topK: 5,
    similarityThreshold: 0.2,
    enforcePermissions: false,
    denseWeight: 0.7,
    keywordWeight: 0.3,
  }),
  labType: z
    .enum(["llm-vs-rag", "retrieval", "cag-vs-rag", "permissions"])
    .default("retrieval"),
});

export const generateSchema = z.object({
  knowledgeBaseId: z.string().uuid().optional().nullable(),
  query: z.string().trim().min(1).max(4000),
  mode: z.enum(["no-context", "rag", "full-context"]).default("rag"),
  userId: z.string().uuid().optional().nullable(),
  documentId: z.string().uuid().optional().nullable(),
  documentIds: z.array(z.string().uuid()).max(50).optional().nullable(),
  model: z.string().trim().min(1).max(120).optional(),
  labType: z
    .enum(["llm-vs-rag", "retrieval", "cag-vs-rag", "permissions"])
    .default("llm-vs-rag"),
  retrieval: retrievalConfigSchema.optional(),
});

export const compareSchema = z.object({
  knowledgeBaseId: z.string().uuid(),
  query: z.string().trim().min(1).max(4000),
  userId: z.string().uuid().optional().nullable(),
  model: z.string().trim().min(1).max(120).optional(),
  labType: z
    .enum(["llm-vs-rag", "retrieval", "cag-vs-rag", "permissions"])
    .default("llm-vs-rag"),
  retrieval: retrievalConfigSchema.default({
    mode: "dense",
    topK: 5,
    similarityThreshold: 0.2,
    enforcePermissions: false,
    denseWeight: 0.7,
    keywordWeight: 0.3,
  }),
});

export const cagVsRagSchema = z.object({
  knowledgeBaseId: z.string().uuid(),
  query: z.string().trim().min(1).max(4000),
  documentIds: z.array(z.string().uuid()).min(1).max(50),
  userId: z.string().uuid().optional().nullable(),
  model: z.string().trim().min(1).max(120).optional(),
  labType: z.literal("cag-vs-rag").default("cag-vs-rag"),
  retrieval: retrievalConfigSchema.default({
    mode: "dense",
    topK: 5,
    similarityThreshold: 0.2,
    enforcePermissions: false,
    denseWeight: 0.7,
    keywordWeight: 0.3,
  }),
});
