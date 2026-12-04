-- AURORA AI Supabase schema with per-user RLS.
create extension if not exists pgcrypto;
create extension if not exists vector with schema extensions;
create table if not exists public.aurora_sync_items (
 user_id uuid not null references auth.users(id) on delete cascade,
 id text not null check(length(id) between 1 and 64),
 kind text not null check(kind in ('chat','project')),
 data text not null default '{}', updated_at bigint not null default 0,
 deleted int not null default 0 check(deleted in (0,1)),
 sts bigint not null default (extract(epoch from now())*1000)::bigint, primary key(user_id,id)
);
create index if not exists aurora_sync_user_sts on public.aurora_sync_items(user_id,sts);
create table if not exists public.aurora_projects (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(name)<=120), description text not null default '',
 content jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists aurora_projects_user_updated on public.aurora_projects(user_id,updated_at desc);
create table if not exists public.aurora_documents (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null, source text not null default '', storage_path text,
 status text not null default 'uploaded' check(status in ('uploaded','processing','ready','failed')), created_at timestamptz not null default now()
);
create table if not exists public.aurora_document_chunks (
 id bigserial primary key, document_id uuid not null references public.aurora_documents(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, content text not null,
 embedding extensions.vector(1536), chunk_index int not null default 0
);
create index if not exists aurora_chunks_user_doc on public.aurora_document_chunks(user_id,document_id,chunk_index);
create table if not exists public.aurora_research_tasks (
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
 prompt text not null check(length(prompt)<=4000), category text not null default 'general',
 status text not null default 'queued' check(status in ('queued','running','awaiting_review','approved','rejected','failed')),
 answer text, evidence jsonb not null default '[]'::jsonb, evaluator_score numeric(4,2),
 evaluation jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), reviewed_at timestamptz
);
create index if not exists aurora_research_status_created on public.aurora_research_tasks(status,created_at desc);
create index if not exists aurora_research_user_created on public.aurora_research_tasks(user_id,created_at desc);
create table if not exists public.aurora_feedback (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 prompt text not null, answer text not null, rating smallint not null check(rating between -1 and 1),
 correction text not null default '', status text not null default 'pending' check(status in ('pending','approved','rejected')), created_at timestamptz not null default now()
);
create table if not exists public.aurora_model_registry (
 model_id text primary key, provider text not null, capabilities jsonb not null default '[]'::jsonb,
 enabled boolean not null default true, last_checked_at timestamptz, last_status text not null default 'unknown',
 latency_ms int, updated_at timestamptz not null default now()
);
create table if not exists public.aurora_audit_events (
 id bigserial primary key, user_id uuid references auth.users(id) on delete set null,
 event_type text not null, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
alter table public.aurora_sync_items enable row level security;
alter table public.aurora_projects enable row level security;
alter table public.aurora_documents enable row level security;
alter table public.aurora_document_chunks enable row level security;
alter table public.aurora_research_tasks enable row level security;
alter table public.aurora_feedback enable row level security;
alter table public.aurora_model_registry enable row level security;
alter table public.aurora_audit_events enable row level security;
drop policy if exists "users manage their own sync items" on public.aurora_sync_items;
create policy "users manage their own sync items" on public.aurora_sync_items for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "users manage their own projects" on public.aurora_projects;
create policy "users manage their own projects" on public.aurora_projects for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "users manage their own documents" on public.aurora_documents;
create policy "users manage their own documents" on public.aurora_documents for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "users manage their own document chunks" on public.aurora_document_chunks;
create policy "users manage their own document chunks" on public.aurora_document_chunks for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "users read own research tasks" on public.aurora_research_tasks;
create policy "users read own research tasks" on public.aurora_research_tasks for select to authenticated using(user_id=auth.uid());
drop policy if exists "users create own research tasks" on public.aurora_research_tasks;
create policy "users create own research tasks" on public.aurora_research_tasks for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "users read own feedback" on public.aurora_feedback;
create policy "users read own feedback" on public.aurora_feedback for select to authenticated using(user_id=auth.uid());
drop policy if exists "users submit own feedback" on public.aurora_feedback;
create policy "users submit own feedback" on public.aurora_feedback for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "authenticated can read enabled model registry" on public.aurora_model_registry;
create policy "authenticated can read enabled model registry" on public.aurora_model_registry for select to authenticated using(enabled=true);
drop policy if exists "users read own audit events" on public.aurora_audit_events;
create policy "users read own audit events" on public.aurora_audit_events for select to authenticated using(user_id=auth.uid());
drop policy if exists "users add own audit events" on public.aurora_audit_events;
create policy "users add own audit events" on public.aurora_audit_events for insert to authenticated with check(user_id=auth.uid());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('aurora-files','aurora-files',false,52428800,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain','text/csv','image/png','image/jpeg','image/webp','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict(id) do nothing;
drop policy if exists "users manage own AURORA files" on storage.objects;
create policy "users manage own AURORA files" on storage.objects for all to authenticated
using(bucket_id='aurora-files' and (storage.foldername(name))[1]=auth.uid()::text)
with check(bucket_id='aurora-files' and (storage.foldername(name))[1]=auth.uid()::text);
