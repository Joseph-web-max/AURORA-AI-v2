# AURORA AI — technical audit (Supabase-only edition)

## Original baseline
The original repository used a single-page HTML/JavaScript frontend plus a Python/FastAPI service. That service contained account routes, a model gateway, knowledge ingestion, model-provider settings, Hugging Face fine-tuning submissions, chat/project sync and a gated feedback/evaluation path. The former Python backend and its hosting blueprint are intentionally not part of this edition.

## Current Supabase-only implementation
- `index.html` retains the existing AURORA interface and now uses the Supabase JavaScript client for persistent Auth sessions, email OTP verification, password recovery and Google OAuth.
- `supabase/functions/aurora-api` provides authenticated model listing, OpenAI-compatible non-streaming and SSE chat completion, configured model fallback, project save/list, per-user chat/project sync, private file listing, feedback, research task submission and administrator review routes.
- `supabase/migrations` creates Postgres tables, indexes, Row Level Security policies, a vector-ready chunk table and a private Storage bucket.
- `supabase/functions/aurora-research-worker` generates one research question per scheduled invocation, optionally gathers public search evidence, produces an answer and a separate model critique, and stores a draft as `awaiting_review`.
- `supabase/schedule-research.sql.example` provides a Cron + pg_net + Vault schedule. It is deliberately not activated until the project owner installs secrets and enables the required Supabase extensions.

## Honest limitations
- The browser configuration is not filled in until the owner supplies their Supabase project URL and public anon/publishable key.
- Actual chat responses require a configured OpenAI-compatible model endpoint. Supabase is the backend and secret store, not a foundation model provider.
- Fallback attempts use only explicitly configured model IDs; automated health probing, latency/cost scoring and task-capability routing are future work.
- The knowledge/document schema exists, but PDF/Office parsing, OCR, embeddings, vector search and citation retrieval are not yet implemented in this branch.
- The research worker is a scheduled, model-assisted drafting loop, not autonomous scientific verification. Human approval is required.
- Fine-tuning, AURORA-owned foundation models, independent image/video models, broad code execution and multimodal training need separate compute pipelines and are not included as functioning features.
- Supabase Edge Functions run Deno/TypeScript. They cannot run the old Python service or perform GPU training.

## Supabase target architecture
1. Static user interface on the existing GitHub Pages site.
2. Supabase Auth for identities, sessions, OAuth and email flows.
3. Supabase Postgres with RLS for messages, projects, research, feedback and metadata.
4. Supabase Storage for private user uploads.
5. Supabase Edge Functions for the authenticated gateway and scheduled research.
6. Supabase Cron, pg_net and Vault for off-page background task invocation and protected secrets.
7. A separately configured model inference endpoint, called only from Edge Functions; model credentials never enter browser code.

## Remove / upgrade / add
- REMOVE from this edition: the old Python/FastAPI deployment files, the previous hosting blueprint, permissive wildcard CORS fallback and any implication that model training/GPU activity is simulated as real.
- UPGRADE: Auth/session handling, model chat gateway, streaming response transport, per-user persistence, secrets handling, deployment workflow and data access rules.
- ADD: Supabase RLS data model, private Storage bucket, configured-model fallback, real scheduled question generation, evaluation drafts and admin review routes.

## Remaining roadmap
Phase 2: continue refining the original workspace and split the monolithic HTML into typed components with regression tests.
Phase 3: provider registry, actual health probes, latency/cost telemetry, task routing and circuit breakers.
Phase 4: document ingestion, OCR, embeddings, pgvector retrieval and citations.
Phase 5: deeper scheduled research, evidence diversity, contradiction analysis, review queue and retention controls.
Phase 6: reproducible fine-tuning jobs on separate GPU infrastructure, immutable datasets, holdout/safety evaluation and model rollback.
Phase 7: independently served language, image, audio and video models as hardware and funding permit.

## Cost and hosting reality
The Supabase Free plan can host the initial database, Auth, private Storage and Edge Functions within its published quotas, but has limits and may pause inactive projects. Model inference charges are separate and depend on the selected provider/model. Fine-tuning and independent model training require additional GPU infrastructure; they are not run by Supabase Edge Functions. See `TRANSFORMATION_ROADMAP.md` and `SECURITY_AND_DEPLOYMENT.md`.

## Verification status
The final frontend inline JavaScript passed Node syntax checking. Both Edge Function files loaded under Node's TypeScript type-stripping mode with a minimal Deno stub, verifying their syntax and module initialization. The archive passed ZIP integrity checks. No Supabase project, Auth email delivery, Google OAuth, database migration, real model endpoint or Cron task has been deployed or end-to-end tested because the owner's project credentials are not yet configured.
