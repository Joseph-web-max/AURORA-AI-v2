# Security and deployment

## Browser config
Edit `supabase-config.js` with the Supabase project URL and anon/publishable key. That public key is expected to be visible in browser code. Never put a service-role/secret key or model provider key in that file.

## Supabase Function secrets
Add in Supabase Dashboard → Edge Functions → Secrets:
- `AURORA_MODEL_BASE_URL` — e.g. `https://api.openai.com/v1` or your OpenAI-compatible provider.
- `AURORA_MODEL_API_KEY` — private provider API key.
- `AURORA_MODEL_NAME` — exact model ID.
- `AURORA_FALLBACK_MODELS` — optional comma-separated fallback model IDs.
- `AURORA_RESEARCH_JUDGE_MODEL` — optional evaluator.
- `AURORA_ADMIN_EMAILS` — administrator email list.
- `AURORA_ALLOWED_ORIGINS` — `https://joseph-web-max.github.io`.
- `AURORA_CRON_SECRET` — random 32+ character secret.
- `TAVILY_API_KEY` — optional public-web research search key.

## Auth setup
1. Authentication → URL Configuration: Site URL `https://joseph-web-max.github.io/AURORA-AI-v2/`; add `https://joseph-web-max.github.io/AURORA-AI-v2/**` to allowed redirect URLs.
2. Enable email confirmations. For six-digit codes, set Confirm signup template to `{{ .Token }}`. Set Reset Password template to `{{ .Token }}` too.
3. Configure Google under Authentication → Providers → Google. In Google Cloud add authorized JavaScript origin `https://joseph-web-max.github.io` (no path), and the Supabase callback URI shown by the Google provider page.
4. Configure custom SMTP for reliable delivery; default email sending has restrictive limits.

## Deploy from GitHub Actions
1. Create the Supabase project.
2. Run `supabase/migrations/202612040001_aurora_core.sql` in SQL Editor (or use CLI migrations).
3. Set the Edge Function secrets above.
4. GitHub repository Settings → Secrets and variables → Actions: create `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD`.
5. Actions → Deploy Supabase backend → Run workflow. It applies migrations and deploys both Edge Functions.
6. Fill `supabase-config.js` with the project URL and public key; commit.
7. Merge the `supabase-only` branch when ready to replace the live site. The current `main` branch has not been changed.

## Activate background research
After deploying functions and setting `AURORA_CRON_SECRET`, edit `supabase/schedule-research.sql.example` with actual project URL and the same secret. Enable pg_cron, pg_net and Vault if prompted, then run SQL in Supabase SQL Editor. Review cron job history, Edge Function logs and pending research tasks. Drafts remain awaiting human review.

## Status
No live Supabase project migration, OAuth, email, model provider, Cron schedule or production deployment is claimed tested because project credentials are not available. The code requires owner setup. GPU training, full OCR/embedding pipeline, image/video generation and arbitrary code execution are not part of this first migration.
