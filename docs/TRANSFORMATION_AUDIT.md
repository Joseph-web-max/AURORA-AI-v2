# AURORA AI transformation — audit and implementation roadmap

## Baseline
The existing project is a single-page HTML/JavaScript frontend, a FastAPI backend, PostgreSQL-compatible persistence, server-side chat/model gateway, file/knowledge ingestion, model-provider configuration, Hugging Face Model Foundry jobs, and a gated feedback/evaluation/fine-tuning path. Preserve these foundations.

## Verified limitations
- The frontend is concentrated in `index.html`; split it into maintainable modules only after regression coverage exists.
- The inference gateway depends on configured external or self-hosted OpenAI-compatible endpoints; this is not yet a separately pre-trained AURORA foundation model.
- Knowledge retrieval is currently lexical matching, not a semantic vector retrieval pipeline.
- Model evolution has approval, holdout evaluation and activation gates, but it is not a continuously operating research laboratory.
- Model Foundry submits Hugging Face jobs when valid credentials, datasets, model IDs and compute are configured; it does not mean training is available by default.
- The current CORS wildcard default is too permissive for an authenticated application. Phase 1 changes this to an explicit origin allowlist.

## Target architecture
1. Web client: React + TypeScript + Vite, responsive ChatGPT-class workspace with original AURORA identity.
2. API: FastAPI, versioned routes, PostgreSQL, migrations, Redis-backed rate limits and task queue.
3. Intelligence gateway: provider registry, health probes, capability metadata, latency/cost tracking, retries, fallback and task-based routing.
4. Knowledge: object storage, document parsers/OCR, chunking, embeddings, pgvector retrieval, source citations and per-user ACLs.
5. Research workers: scheduled question discovery, source acquisition, multi-model answers, independent evaluation, contradiction detection and admin review.
6. Model evolution: curated datasets, deduplication, immutable train/validation/holdout splits, reproducible fine-tuning, regression/safety evaluations, approval and rollback.
7. Multimodal labs: separate image, audio and video pipelines with explicit provider/model status and compute budgets.
8. Operations: admin console, audit logs, metrics, alerts, backups, secrets management, CI tests and staged deployments.

## Database domains
Users/sessions/roles; conversations/messages/attachments; provider_models/probes/usage; knowledge_sources/chunks/embeddings; research_tasks/questions/runs/evidence/evaluations; feedback/reviewed_examples/dataset_versions; training_runs/model_versions/evaluation_results; audit_events and cost_records.

## Remove / upgrade / add
- REMOVE: wildcard CORS defaults, unverified “online” claims, simulated training/GPU indicators, duplicate navigation and dead controls once confirmed.
- UPGRADE: monolithic frontend, lexical retrieval, in-memory rate limiting, model routing/health checks, observability, authentication hardening and Foundry job lifecycle.
- ADD: persistent research workers, model registry and evaluations, semantic retrieval, dataset governance, admin approval/rollback, multimodal job queues and cost controls.

## Phased delivery
Phase 1: security and deployment baseline; exact CORS allowlist, secrets, health checks, CI and regression tests.
Phase 2: split frontend into typed modules while preserving current workflows; responsive conversation UX, settings, attachments, streaming and error states.
Phase 3: provider registry, real health probes, failover, capability routing and usage telemetry.
Phase 4: document pipeline, embeddings, pgvector, citations and access-control tests.
Phase 5: persistent scheduled research queue, multi-model review, source/evidence records and admin approvals.
Phase 6: controlled fine-tuning with immutable datasets, independent holdout evaluation, safety gates and rollback.
Phase 7: image/audio/video pipelines and AURORA-owned inference models as hardware and funding permit.

## Reality and cost
Knowledge acquisition/RAG is the least expensive route and can run on modest CPU infrastructure, though embedding and storage incur costs. Fine-tuning requires suitable GPUs or a paid hosted training service and careful evaluation. Training a competitive foundation model from scratch requires very large datasets, distributed GPU clusters, specialist staff and substantial ongoing capital; it is not a realistic near-term target for a small free-tier deployment. Independent image/video foundation models are even more compute- and data-intensive. Start by adapting open-weight models and serving them on rented or owned GPU infrastructure.

## Deployment notes
The current Render Blueprint uses a free web service and requires externally supplied database/model/email/Google credentials. Changing the Blueprint does not automatically guarantee existing service environment variables have changed; verify `AURORA_ALLOWED_ORIGINS` in Render after deploying this branch. The allowed origin is the origin only (no `/AURORA-AI-v2/` path).

## Verification status
The Phase 1 Python source compiles successfully. No live production deployment or end-to-end authenticated browser test is claimed by this commit.
