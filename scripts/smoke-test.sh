#!/usr/bin/env bash
set -euo pipefail
: "\${SUPABASE_URL:?Set SUPABASE_URL}"
: "\${SUPABASE_ANON_KEY:?Set SUPABASE_ANON_KEY}"
FUNCTION_URL="\${SUPABASE_URL%/}/functions/v1/aurora-api"
echo "Health endpoint:"
curl -fsS "$FUNCTION_URL/health" -H "apikey: $SUPABASE_ANON_KEY"
echo
echo "Authenticated model list example:"
echo 'curl -fsS "$FUNCTION_URL/ai/native/models" -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $ACCESS_TOKEN"'
