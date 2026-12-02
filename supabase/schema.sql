-- GapFinder AI Database Schema & pgvector Setup
-- Run this script in your Supabase SQL Editor.

-- 1. Enable required extensions
create extension if not exists vector;
create extension if not exists pgcrypto;

-- 2. Study Documents table
create table if not exists public.study_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text not null,
  topic text not null,
  raw_content text not null,
  chunk_count integer not null default 0,
  indexing_status text not null default 'indexed' check (indexing_status in ('pending', 'indexed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Document Chunks table with pgvector embeddings (768 dims)
-- 768 dimensions matches Google text-embedding-004 / gemini-embedding-001 (outputDimensionality: 768)
-- and OpenAI text-embedding-3-small (dimensions: 768), enabling seamless provider switching.
create table if not exists public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.study_documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  token_estimate integer not null,
  char_start integer not null,
  char_end integer not null,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(768) not null,
  created_at timestamptz not null default now()
);

-- 4. Diagnostic Attempts table
create table if not exists public.diagnostic_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid references public.study_documents(id) on delete set null,
  topic text not null,
  question text not null,
  question_type text not null default 'conceptual',
  rubric_points jsonb not null default '[]'::jsonb,
  student_answer text not null,
  mastery_score integer not null check (mastery_score >= 0 and mastery_score <= 100),
  status text not null check (status in ('mastered', 'partial', 'gap')),
  feedback_summary text not null,
  correct_points jsonb not null default '[]'::jsonb,
  missed_points jsonb not null default '[]'::jsonb,
  source_chunk_ids uuid[] not null default '{}',
  source_evidence jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. Knowledge Gaps table
create table if not exists public.knowledge_gaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid references public.study_documents(id) on delete set null,
  attempt_id uuid references public.diagnostic_attempts(id) on delete cascade,
  topic text not null,
  concept text not null,
  gap_description text not null,
  misconception_type text not null check (misconception_type in ('omission', 'misconception', 'shallow_understanding')),
  severity text not null check (severity in ('high', 'medium', 'low')),
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  cited_chunk_ids uuid[] not null default '{}',
  cited_excerpts jsonb not null default '[]'::jsonb,
  remediation_explanation text,
  follow_up_question text,
  study_focus jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Indexes for fast filtering & HNSW vector similarity search
create index if not exists study_documents_user_idx
  on public.study_documents (user_id, created_at desc);

create index if not exists document_chunks_doc_idx
  on public.document_chunks (document_id, chunk_index);

create index if not exists document_chunks_user_idx
  on public.document_chunks (user_id);

-- HNSW index works immediately even on small or empty tables (unlike ivfflat)
create index if not exists document_chunks_embedding_hnsw_idx
  on public.document_chunks using hnsw (embedding vector_cosine_ops);

create index if not exists diagnostic_attempts_user_idx
  on public.diagnostic_attempts (user_id, created_at desc);

create index if not exists knowledge_gaps_user_status_idx
  on public.knowledge_gaps (user_id, status, severity);

-- 7. Updated-at trigger helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_study_documents_updated_at on public.study_documents;
create trigger set_study_documents_updated_at
  before update on public.study_documents
  for each row execute function public.handle_updated_at();

drop trigger if exists set_knowledge_gaps_updated_at on public.knowledge_gaps;
create trigger set_knowledge_gaps_updated_at
  before update on public.knowledge_gaps
  for each row execute function public.handle_updated_at();

-- 8. Row-Level Security (RLS)
alter table public.study_documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.diagnostic_attempts enable row level security;
alter table public.knowledge_gaps enable row level security;

-- study_documents policies
drop policy if exists "Users can view their own study documents" on public.study_documents;
create policy "Users can view their own study documents"
  on public.study_documents for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own study documents" on public.study_documents;
create policy "Users can insert their own study documents"
  on public.study_documents for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own study documents" on public.study_documents;
create policy "Users can update their own study documents"
  on public.study_documents for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own study documents" on public.study_documents;
create policy "Users can delete their own study documents"
  on public.study_documents for delete
  using (auth.uid() = user_id);

-- document_chunks policies
drop policy if exists "Users can view their own document chunks" on public.document_chunks;
create policy "Users can view their own document chunks"
  on public.document_chunks for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own document chunks" on public.document_chunks;
create policy "Users can insert their own document chunks"
  on public.document_chunks for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own document chunks" on public.document_chunks;
create policy "Users can delete their own document chunks"
  on public.document_chunks for delete
  using (auth.uid() = user_id);

-- diagnostic_attempts policies
drop policy if exists "Users can view their own diagnostic attempts" on public.diagnostic_attempts;
create policy "Users can view their own diagnostic attempts"
  on public.diagnostic_attempts for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own diagnostic attempts" on public.diagnostic_attempts;
create policy "Users can insert their own diagnostic attempts"
  on public.diagnostic_attempts for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own diagnostic attempts" on public.diagnostic_attempts;
create policy "Users can delete their own diagnostic attempts"
  on public.diagnostic_attempts for delete
  using (auth.uid() = user_id);

-- knowledge_gaps policies
drop policy if exists "Users can view their own knowledge gaps" on public.knowledge_gaps;
create policy "Users can view their own knowledge gaps"
  on public.knowledge_gaps for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own knowledge gaps" on public.knowledge_gaps;
create policy "Users can insert their own knowledge gaps"
  on public.knowledge_gaps for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own knowledge gaps" on public.knowledge_gaps;
create policy "Users can update their own knowledge gaps"
  on public.knowledge_gaps for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own knowledge gaps" on public.knowledge_gaps;
create policy "Users can delete their own knowledge gaps"
  on public.knowledge_gaps for delete
  using (auth.uid() = user_id);

-- 9. Vector similarity search RPC
-- Uses cosine distance (<=>) converted to similarity (1 - distance).
-- Runs as SECURITY INVOKER so RLS on document_chunks always enforces user isolation.
create or replace function public.match_document_chunks(
  query_embedding vector(768),
  match_count integer default 5,
  filter_document_id uuid default null,
  filter_topic text default null,
  similarity_threshold double precision default 0.15
)
returns table (
  id uuid,
  document_id uuid,
  chunk_index integer,
  content text,
  char_start integer,
  char_end integer,
  metadata jsonb,
  similarity double precision
)
language sql
stable
as $$
  select
    dc.id,
    dc.document_id,
    dc.chunk_index,
    dc.content,
    dc.char_start,
    dc.char_end,
    dc.metadata,
    1 - (dc.embedding <=> query_embedding) as similarity
  from public.document_chunks dc
  where
    dc.user_id = auth.uid()
    and (filter_document_id is null or dc.document_id = filter_document_id)
    and (
      filter_topic is null
      or lower(coalesce(dc.metadata->>'topic', '')) = lower(filter_topic)
    )
    and (1 - (dc.embedding <=> query_embedding)) >= similarity_threshold
  order by dc.embedding <=> query_embedding asc
  limit greatest(match_count, 1);
$$;

-- 10. Explicit Schema, Table & RPC Grants
-- Required on Supabase projects where default privileges do not auto-grant to authenticated/service_role.
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete
  on public.study_documents,
     public.document_chunks,
     public.diagnostic_attempts,
     public.knowledge_gaps
  to authenticated, service_role;

grant all on all sequences in schema public to authenticated, service_role;

grant execute
  on function public.match_document_chunks(vector(768), integer, uuid, text, double precision)
  to authenticated, service_role;

-- 11. Reload PostgREST schema cache so API routes see new tables/RPC immediately
notify pgrst, 'reload schema';

