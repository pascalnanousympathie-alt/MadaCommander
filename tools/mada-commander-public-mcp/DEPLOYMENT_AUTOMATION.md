# GitHub/Vercel deployment automation

## Project mapping

- GitHub repository: `pascalnanousympathie-alt/MadaCommander` (independent source)
- Existing canonical Vercel project: `mada-commander-public-mcp` (preserve existing domain, database, OAuth and encrypted environment settings; Git cutover pending)
- Root directory: `tools/mada-commander-public-mcp`
- Production branch: `main`

Do not assume Git cutover has completed. Confirm Vercel GitHub App access to the independent repository, then stage the exact reviewed commit without moving the production alias. Preserve the existing production deployment and rollback target. Validate a new preview, the Git integration, readiness, OAuth and tenant isolation before production promotion. The CI workflow runs on pull requests or manually; canonical smoke is an explicit manual option. The canary is manual during migration to avoid duplicate monitoring and private Actions quota use.

## Runtime release and marketplace release are separate

The owner has selected a **private ChatGPT plugin** for now. MCP actions remain protected by existing OAuth and pairing controls; public health and discovery endpoints remain reachable. Private distribution does not mean that the network endpoint itself is private. No changes to those controls are authorized
by this distinction.

For a private runtime candidate, require all of the following before any canonical alias transfer:

- Dedicated Supabase/Postgres `MADA_COMMANDER_DATABASE_URL` in Production and verified schema.
- Google OAuth configuration and real Google sign-in, exact issuer/resource/redirect and PKCE controls.
- The existing independent source Git integration, exact reviewed SHA, and tested rollback target.
- `npm run verify`, dependency audit, the real two-account tenant-isolation test, and
  `npm run smoke:production -- --expect-ready` against the candidate with the exact canonical issuer.
  An unconfigured domain challenge is expected in private mode; this smoke still verifies its
  fail-closed HTTP 503 behavior. Use the enhanced smoke transport origin option for the candidate.
- Actual authorized OAuth and paired-agent operation after promotion; verify quotas and runtime logs.
  Do not transfer the alias if pre-promotion checks or real isolation evidence are missing.

For a later **public marketplace release**, all runtime gates remain required, plus:
- Verified publishing identity and official submission access.
- Exact portal-issued `OPENAI_APPS_CHALLENGE_TOKEN`, verified as plain text with
  `--expect-domain-challenge` and the independent expected token provided securely.
- Separate reviewer identity, real demonstration and official review/approval.

No fabricated challenge, no bypass of authentication or tenant isolation, no automatic promotion.
Keep existing production until the private candidate passes its gates. Do not delete legacy
LudoMada source or retire the old project until dependency review, verified cutover and rollback.
