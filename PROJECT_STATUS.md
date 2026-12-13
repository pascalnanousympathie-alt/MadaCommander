# Mada Commander — repository migration

- Independent repository: pascalnanousympathie-alt/MadaCommander
- Source snapshot: LudoMada 84aa406432c27f3eba48c6c18e78012bb4edd407 (118 tracked Mada-only files including two workflows).
- Rollback fixture v0.1.3: original 6dc98b01ff227755bebc1bddc9155b3ac7ddcd37; independent exact subtree commit aa7603c5283045502065cdb066f87c19ff0435b7; tag agent-fixture-v0.1.3.
- Production before migration: dpl_AYXCXacCCC96mLV4Hmu6uMwvd7Pe, source 70d7a45e8b4beff516f88b90c7b07b6f7ecb9ff3. Keep the existing canonical domain and OAuth/pairing/database/quotas.
- Active installed agent: v0.1.4. Previous isolated media suite verified 31 operations; native suite exceeded its overall 100-second limit after six successful checks/builds; Android SDK build-readiness assertion failed; local Chromium Browser.getVersion timed out. These are not full-suite PASS claims.
- Public plugin review: draft only. 190 tool names and flags reviewed; 570 draft rationales recorded; independent reviewer account/demo, domain challenge, publisher identity and official scan still pending.
- CI: preserve all implementation/security/tenant/release/functional gates. PR and manual execution retained; automatic private-repo main builds and duplicate 15-minute runtime canary are deferred until Git cutover and quota policy are verified. The canonical smoke gate is manual and does not prove commit parity. No automatic production promotion.
- Migration does not delete old repository files, rewrite their history, or alter LudoMada's local worktree. Do not delete legacy source before deployment cutover and rollback verification.


## Private stable release track — 2026-12-13

- Owner decision: keep the existing OpenAI plugin PRIVATE. Defer identity verification, official domain challenge, reviewer, public listing and live billing. Do not alter plugin sharing, provider opt-ins or production auth.
- Vercel Git integration is now confirmed by the Git deployment context: canonical project prj_TERRTspe5MJdBXgrs5vLkK1wpQRz links to pascalnanousympathie-alt/MadaCommander; old auto project remains linked to LudoMada. This supersedes the previous pending-link note. Production alias transfer has not yet been verified.
- Runtime release checks and later marketplace submission checks are documented separately in tools/mada-commander-public-mcp/DEPLOYMENT_AUTOMATION.md. Runtime security and rollback gates are not removed.
- Live source before private cutover: dpl_AYXCXacCCC96mLV4Hmu6uMwvd7Pe. Previous staged candidate dpl_5zcSyWEbruRgBtTe4LxEq9ycgp9u uses main 5535f99acb1509fcc5c4c283ad5af25452a75030.
- Previous full PR checks: GitHub Actions 49076861566 (Linux, Windows, macOS, isolated PostgreSQL, local browser/media/native/Android, package install/update/rollback) and 49076861502 (canonical canary) passed. They do not validate subsequent changes.
- New candidate agent version 0.1.5: distinguish fixed safe Opera CDP failures; reject redirects and malformed CDP responses; no browser debug port is enabled by these changes. Paired Termux port 9223 refused a loopback connection; 9222 timed out. The underlying native browser service is not yet available. The separate isolated browser integration remains available subject to installed capabilities.
- Targeted smoke/Opera fixtures passed 9/9; real worker TCP-drop reconnect test passed with no duplicate local write and unchanged pairing configuration. Additional checks on this candidate are still required before promotion or agent upgrade.
- Original worktrees remain unchanged. Do not delete any of the 49 legacy Mada paths before reviewed migration and verified rollback.
