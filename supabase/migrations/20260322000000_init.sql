-- GenAI Systems Lab schema (prefixed with gsl_)
-- Safe to share a database with another application.
-- To remove later, run: supabase/drop_gsl.sql
-- Requires pgvector

create extension if not exists vector;
create extension if not exists pgcrypto;

create table if not exists gsl_knowledge_bases (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists gsl_documents (
  id uuid primary key default gen_random_uuid(),
  knowledge_base_id uuid not null references gsl_knowledge_bases(id) on delete cascade,
  title text not null,
  file_name text not null,
  file_type text not null,
  storage_path text not null,
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  version integer not null default 1 check (version >= 1),
  team text,
  classification text not null default 'internal'
    check (classification in ('public', 'internal', 'confidential', 'restricted')),
  environment text,
  effective_date timestamptz,
  extracted_text text,
  chunk_config jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists gsl_documents_knowledge_base_id_idx on gsl_documents(knowledge_base_id);
create index if not exists gsl_documents_status_idx on gsl_documents(status);
create index if not exists gsl_documents_team_idx on gsl_documents(team);
create index if not exists gsl_documents_classification_idx on gsl_documents(classification);

-- Embedding dimensions default to 1536 (text-embedding-3-small).
-- Change the vector size here if you use a different embedding model.
create table if not exists gsl_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references gsl_documents(id) on delete cascade,
  knowledge_base_id uuid not null references gsl_knowledge_bases(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  token_count integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists gsl_chunks_document_id_idx on gsl_chunks(document_id);
create index if not exists gsl_chunks_knowledge_base_id_idx on gsl_chunks(knowledge_base_id);
create index if not exists gsl_chunks_content_fts_idx on gsl_chunks using gin (to_tsvector('english', content));

-- Cosine similarity index for dense retrieval
create index if not exists gsl_chunks_embedding_hnsw_idx
  on gsl_chunks
  using hnsw (embedding vector_cosine_ops);

create table if not exists gsl_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  team text not null,
  role text not null,
  clearance_level integer not null default 1 check (clearance_level >= 0),
  created_at timestamptz not null default now()
);

create table if not exists gsl_document_permissions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references gsl_documents(id) on delete cascade,
  team text,
  role text,
  minimum_clearance_level integer not null default 1,
  can_read boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists gsl_document_permissions_document_id_idx
  on gsl_document_permissions(document_id);

create table if not exists gsl_query_traces (
  id uuid primary key default gen_random_uuid(),
  knowledge_base_id uuid references gsl_knowledge_bases(id) on delete set null,
  user_id uuid references gsl_users(id) on delete set null,
  lab_type text not null,
  query text not null,
  mode text not null,
  retrieval_config jsonb,
  prompt_template text,
  system_prompt text,
  evidence_prompt text,
  user_prompt text,
  retrieved_chunk_count integer not null default 0,
  prompt_token_estimate integer not null default 0,
  completion_token_estimate integer not null default 0,
  retrieval_latency_ms integer not null default 0,
  generation_latency_ms integer not null default 0,
  total_latency_ms integer not null default 0,
  model text,
  response text,
  error text,
  citations jsonb not null default '[]'::jsonb,
  grounding_status text,
  created_at timestamptz not null default now()
);

create index if not exists gsl_query_traces_created_at_idx on gsl_query_traces(created_at desc);
create index if not exists gsl_query_traces_knowledge_base_id_idx on gsl_query_traces(knowledge_base_id);

create table if not exists gsl_retrieval_results (
  id uuid primary key default gen_random_uuid(),
  query_trace_id uuid not null references gsl_query_traces(id) on delete cascade,
  chunk_id uuid references gsl_chunks(id) on delete set null,
  rank integer not null,
  similarity_score double precision,
  keyword_score double precision,
  combined_score double precision,
  passed_permission_filter boolean not null default true,
  filter_reason text,
  created_at timestamptz not null default now()
);

create index if not exists gsl_retrieval_results_query_trace_id_idx
  on gsl_retrieval_results(query_trace_id);

-- Dense retrieval helper (cosine distance). Similarity = 1 - distance.
create or replace function gsl_match_chunks(
  query_embedding vector(1536),
  match_knowledge_base uuid,
  match_count integer default 10
)
returns table (
  id uuid,
  document_id uuid,
  knowledge_base_id uuid,
  chunk_index integer,
  content text,
  token_count integer,
  metadata jsonb,
  similarity double precision
)
language sql
stable
as $$
  select
    c.id,
    c.document_id,
    c.knowledge_base_id,
    c.chunk_index,
    c.content,
    c.token_count,
    c.metadata,
    1 - (c.embedding <=> query_embedding) as similarity
  from gsl_chunks c
  where c.knowledge_base_id = match_knowledge_base
    and c.embedding is not null
  order by c.embedding <=> query_embedding
  limit greatest(match_count, 1);
$$;

-- Seed demo users
insert into gsl_users (id, name, email, team, role, clearance_level)
values
  ('11111111-1111-4111-8111-111111111111', 'Anita', 'anita@example.com', 'devops', 'DevOps Engineer', 3),
  ('22222222-2222-4222-8222-222222222222', 'Ravi', 'ravi@example.com', 'hr', 'HR Manager', 2),
  ('33333333-3333-4333-8333-333333333333', 'Meera', 'meera@example.com', 'finance', 'Finance Manager', 2),
  ('44444444-4444-4444-8444-444444444444', 'Admin', 'admin@example.com', 'platform', 'Platform Administrator', 5)
on conflict (email) do nothing;

-- Seed sample knowledge base
insert into gsl_knowledge_bases (id, name, description)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Incident Management',
  'Demo knowledge base for P1 incident response, deployment, HR and finance policies.'
)
on conflict (id) do nothing;
