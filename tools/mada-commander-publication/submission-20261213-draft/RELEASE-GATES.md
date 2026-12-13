# Release and legacy-cleanup gates — 2026-12-13

State: technical candidate READY; NOT approved for public release. Keep the current canonical domain and active private MCP working.

| Gate | Evidence | Decision |
|---|---|---|
| Independent source | MadaCommander main 5535f99acb1509fcc5c4c283ad5af25452a75030; CI run 49074779335 success on 3 OSes | PASS |
| Staged build | dpl_5zcSyWEbruRgBtTe4LxEq9ycgp9u, production target, same source commit | PASS |
| Runtime smoke | 12/12; exact canonical OAuth issuer; 190 OAuth-scoped tools | PASS for not-configured domain challenge mode |
| Improved smoke | a082a9174e3f42ea50de0bccee51a5731e487e33, 7/7 fixture tests; candidate 12/12 | PASS on tested branch |
| Existing Vercel project Git link | Project details and Git deployment context do not list a linked repo; branch-specific preview environment creation returned 400 project has no connected Git repository | BLOCKED |
| Portal challenge | Canonical and candidate smoke show challenge not configured; no portal-issued value | BLOCKED |
| Reviewer access and video | Separate Google test identity and real recording absent | BLOCKED |
| Promotion | Current canonical alias remains dpl_AYXCXacCCC96mLV4Hmu6uMwvd7Pe; keep rollback | BLOCKED by existing release gates |
| Public publication | Private Cloud plugin still separate; no approved public review | BLOCKED |

## Safe next actions

1. In existing project Settings > Git, connect only pascalnanousympathie-alt/MadaCommander. Verify GitHub integration access, root directory tools/mada-commander-public-mcp, production branch main, and preserve manual promotion. Do not create a second production project or move secrets. Test a non-production push and its generated deployment. Correct preview issuer only for the intended preview branch.
2. In the verified publishing organization, upload the draft package after completing verified identity metadata. Use the exact challenge presented by the dashboard; configure it only for the corresponding canonical challenge URL. Do not replace another plugin's challenge. Verify plain text exact match; never fabricate a token or echo private credentials.
3. Rebuild staged production with the correct environment and reviewed source; run the enhanced smoke script with canonical issuer and candidate transport. For configured challenge use --expect-domain-challenge and the independently obtained portal value in MADA_SMOKE_EXPECTED_DOMAIN_CHALLENGE (secure environment). Complete real reviewer OAuth and isolation tests before promotion. Confirm the rollback target still exists. After authorized promotion, verify canonical alias, health, existing agent and quota, error logs and OAuth.
4. Only then remove legacy Mada-only source using a reviewed, scoped cleanup PR. Do not touch the user's existing dirty LudoMada checkout. The old auto Vercel project is still Git-linked to LudoMada; assess its role and unlink/retire it only with explicit authorization and without changing the canonical service.

## Legacy cleanup preflight

- LudoMada remote main checked at 158d77d3443564bb3774ee5949b09f1309d1132b.
- 49 paths scoped to tools/mada-commander-public-mcp/, tools/mada-commander-publication/ and two .github/workflows/mada-commander-*.yml files.
- All 49 paths exist in independent MadaCommander main; 17 identical blobs, 32 changed blobs, zero missing paths. Changes must be reviewed for unique functionality before deletion.
- Read-only git grep on that exact LudoMada commit found no external tracked text references to those two directory paths (not an exhaustive dependency or deployment scan).
- Existing local LudoMada working tree had 21 dirty entries. No deletion, merge or change to it was performed.
- Recheck exact main HEAD and dependency graph immediately before a cleanup PR. Inspect changed versions, retain history and rollback; never rewrite LudoMada history or remove unrelated files.

Official references:
https://vercel.com/docs/cli/git
https://developers.openai.com/plugins/deploy/submission
