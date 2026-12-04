# AURORA AI — Supabase-only transformation

## Implemented in this package
- Retains AURORA's current web workspace; switches built-in sign-in/sign-up/recovery to Supabase Auth.
- Supabase Postgres schema with RLS for per-user chats, projects, documents, feedback and research tasks.
- Supabase Storage private bucket and user-folder policy.
- Edge API: health, model listing, OpenAI-compatible chat completions, configured model fallback, project storage, chat/project sync, file listing and research tasks.
- Google OAuth through Supabase Auth; email/password and OTP flows.
- A scheduled worker generates research questions, gets model answers, optionally collects public search evidence, gets a second-model critique and stores drafts as `awaiting_review`.
- Render blueprint and FastAPI runtime removed from this branch.

## Boundaries
Supabase Edge Functions run TypeScript/Deno; they do not run the former FastAPI Python service. This is a real core migration, not a claim every old route is ported. Model Foundry GPU fine-tuning, arbitrary code execution, full OCR/document ingestion, embeddings, image generation and video generation are not yet migrated. Their routes report unavailable; no fake GPU or progress states are added.

Supabase stores data and secrets but does not supply a foundation model or GPU. Chat needs an OpenAI-compatible model endpoint/key stored as Edge Function secrets. Training open-weight models needs separate GPU compute. Edge Functions are for orchestration and network calls, not training.

## Target architecture
GitHub Pages serves the static frontend; Supabase Auth for identity; Postgres + RLS for user data; Storage for private files; Edge Functions for AI gateway; Cron + pg_net + Vault for scheduled research. GPU workers may be integrated later behind the gateway.

## Phases
1. Supabase security/auth foundation — implemented here.
2. Preserve the interface, then progressively refactor the single-file frontend into typed components and add accessibility/regression tests.
3. Add model probes, cost/latency telemetry, capability routing, circuit breakers and failover.
4. Add document parsing, OCR, embeddings, pgvector search and source citations.
5. Expand research source diversity, deduplication, claim evidence, contradiction detection, human review and audit.
6. Fine-tune on an external GPU runner using immutable datasets, holdouts, safety evaluation, promotion and rollback.
7. Deploy independent language/image/audio/video models on suitably sized GPU infrastructure.

## Supabase Free constraints (checked 4 Dec 2026)
Supabase lists Free quotas of 500 MB database, 1 GB storage, 5 GB egress and 50,000 MAU; projects can pause after one week inactive. Free Edge Functions have 256 MB memory, 150 seconds wall-clock and 2 seconds CPU per worker. Suitable for I/O orchestration, not GPU training.
Sources: https://supabase.com/pricing ; https://supabase.com/docs/guides/functions/limits ; https://supabase.com/docs/guides/cron

## Architecture diagram

```mermaid
flowchart TD
  A[GitHub Pages: AURORA static workspace] --> B[Supabase Auth]
  A --> C[Supabase Edge Function: aurora-api]
  C --> D[Supabase Postgres + RLS]
  C --> E[Supabase Storage: private user files]
  C --> F[Configured OpenAI-compatible model endpoint]
  G[Supabase Cron + pg_net + Vault] --> H[aurora-research-worker Edge Function]
  H --> D
  H --> I[Optional public web search provider]
  H --> F
  J[Admin account] --> C
```

GitHub Pages serves only static files; Supabase is the backend. The external model endpoint is an inference dependency whose secret remains in Supabase Function secrets.
