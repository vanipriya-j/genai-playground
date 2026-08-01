/**
 * Prefixed schema identifiers for GenAI Systems Lab.
 * Keeps lab tables separate from other apps in a shared Postgres database.
 * Drop later with: supabase/drop_gsl.sql
 */
export const GSL_PREFIX = "gsl_" as const;

export const GSL_TABLES = {
  knowledgeBases: `${GSL_PREFIX}knowledge_bases`,
  documents: `${GSL_PREFIX}documents`,
  chunks: `${GSL_PREFIX}chunks`,
  users: `${GSL_PREFIX}users`,
  documentPermissions: `${GSL_PREFIX}document_permissions`,
  queryTraces: `${GSL_PREFIX}query_traces`,
  retrievalResults: `${GSL_PREFIX}retrieval_results`,
} as const;

export const GSL_FUNCTIONS = {
  matchChunks: `${GSL_PREFIX}match_chunks`,
} as const;

/** Private Supabase Storage bucket for uploaded source files. */
export const GSL_STORAGE_BUCKET = "gsl-documents";
