# GitHub/Vercel deployment automation

## Project mapping

- GitHub repository: `pascalnanousympathie-alt/MadaCommander` (independent source)
- Existing canonical Vercel project: `mada-commander-public-mcp` (preserve existing domain, database, OAuth and encrypted environment settings; Git cutover pending)
- Root directory: `tools/mada-commander-public-mcp`
- Production branch: `main`

Do not assume Git cutover has completed. Confirm Vercel GitHub App access to the independent repository, then stage the exact reviewed commit without moving the production alias. Preserve the existing production deployment and rollback target. Validate a new preview, the Git integration, readiness, OAuth and tenant isolation before production promotion. The CI workflow runs on pull requests or manually; canonical smoke is an explicit manual option. The canary is manual during migration to avoid duplicate monitoring and private Actions quota use.

## Production safety gate

The service must remain fail-closed until all of these are true:

- A dedicated Supabase/Postgres `MADA_COMMANDER_DATABASE_URL` is installed in Vercel Production and the schema migration completes.
- `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET` are correctly configured and real Google OAuth sign-in has been exercised.
- `OPENAI_APPS_CHALLENGE_TOKEN` contains the exact value issued by the OpenAI Plugin submission portal and `/.well-known/openai-apps-challenge` returns that exact value as plain text.
- `npm run verify`, `npm audit --omit=dev --audit-level=high`, `npm run smoke:production -- --expect-ready`, and the two-account tenant-isolation test pass.

Do not transfer the existing public alias or disable any fail-closed check until the new Git-backed deployment passes those conditions.
