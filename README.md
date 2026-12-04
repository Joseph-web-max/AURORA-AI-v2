# AURORA AI — Supabase-only edition

The backend in this package is Supabase. It includes no Render service, blueprint or deployment. GitHub Pages remains the static frontend host.

## Included
- `index.html`: existing AURORA workspace adapted to Supabase Auth and Edge API.
- `supabase-config.js`: public project URL/key placeholders.
- `supabase/`: SQL migration, Edge Functions, config and research Cron example.
- `docs/`: architecture, roadmap, security and deployment.
- `.github/workflows/deploy-supabase.yml`: manually triggered Supabase deployment.

## Setup
1. Create Supabase project.
2. Run `supabase/migrations/202612040001_aurora_core.sql` in Supabase SQL Editor.
3. Configure Auth, email OTP templates, Google provider and server secrets in `docs/SECURITY_AND_DEPLOYMENT.md`.
4. Fill `supabase-config.js` with project URL and public anon/publishable key.
5. Deploy functions using Actions or Supabase CLI.
6. Test health, signup, email confirmation, login, models list and a chat request.
7. Optionally activate scheduled research after manual tests.

Supabase does not supply a foundation model or GPU. Configure an OpenAI-compatible inference endpoint as Function secrets. Edge Functions cannot run the former Python backend or GPU training. Unported advanced routes return explicit unavailable responses, not fake success.
