-- Drop all GenAI Systems Lab (gsl_) objects from a shared database.
-- Safe for shared DBs: only removes objects with the gsl_ / gsl- prefix.
-- Run this in the Supabase SQL Editor when you want the lab gone.

drop function if exists gsl_match_chunks(vector, uuid, integer);

drop table if exists gsl_retrieval_results cascade;
drop table if exists gsl_query_traces cascade;
drop table if exists gsl_document_permissions cascade;
drop table if exists gsl_chunks cascade;
drop table if exists gsl_documents cascade;
drop table if exists gsl_users cascade;
drop table if exists gsl_knowledge_bases cascade;

-- Storage bucket must be emptied/deleted in the Supabase Storage UI:
-- bucket name: gsl-documents
