# Mada Commander — repository migration

- Independent repository: pascalnanousympathie-alt/MadaCommander
- Source snapshot: LudoMada 84aa406432c27f3eba48c6c18e78012bb4edd407 (118 tracked Mada-only files including two workflows).
- Rollback fixture v0.1.3: original 6dc98b01ff227755bebc1bddc9155b3ac7ddcd37; independent exact subtree commit aa7603c5283045502065cdb066f87c19ff0435b7; tag agent-fixture-v0.1.3.
- Production before migration: dpl_AYXCXacCCC96mLV4Hmu6uMwvd7Pe, source 70d7a45e8b4beff516f88b90c7b07b6f7ecb9ff3. Keep the existing canonical domain and OAuth/pairing/database/quotas.
- Active installed agent: v0.1.4. Previous isolated media suite verified 31 operations; native suite exceeded its overall 100-second limit after six successful checks/builds; Android SDK build-readiness assertion failed; local Chromium Browser.getVersion timed out. These are not full-suite PASS claims.
- Public plugin review: draft only. 190 tool names and flags reviewed; 570 draft rationales recorded; independent reviewer account/demo, domain challenge, publisher identity and official scan still pending.
- CI: preserve all implementation/security/tenant/release/functional gates. PR and manual execution retained; automatic private-repo main builds and duplicate 15-minute runtime canary are deferred until Git cutover and quota policy are verified. The canonical smoke gate is manual and does not prove commit parity. No automatic production promotion.
- Migration does not delete old repository files, rewrite their history, or alter LudoMada's local worktree. Do not delete legacy source before deployment cutover and rollback verification.
