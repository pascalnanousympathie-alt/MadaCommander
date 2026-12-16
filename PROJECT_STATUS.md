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

## Private stable improvements — 2026-12-13

- Canonical deployment dpl_2NXeJJVnRXhpWh7P729MrutcYZvp serves v0.1.5; old auto project is paused (DEPLOYMENT_PAUSED). The prior production rollback remains.
- LudoMada PR #269 merged at 18261e04a3e090318454c96aa31f3dfa74ef521a. Security Audit 49085899850, CI 49085899575 and Release Gate 49085899608 all succeeded; local dirty worktree was not modified.
- v0.1.6 candidate adds account-scoped job dashboard/cancel-queued, exact-byte binary chunk replay, slow-network archive staging and isolated Termux offline installation. Targeted tests 27/27 and isolated PostgreSQL tenant tests 19/19 passed.
- GPG encrypted synthetic backup/restore passed; production credential/key setup and off-device backup are not verified. Short soak 2/2. Actual long endurance and Android reboot need evidence.
- Candidate does not change the 190-tool catalogue, publishing visibility, OAuth permissions, agent pairing, AI provider opt-ins or live payment activation. Read PRIVATE_OPERATIONS.md. No new runtime promotion until new CI and candidate gates.

## Private recovery and general workspace candidate — 2026-12-13

- Live canonical v0.1.6 is ONLINE (dpl_CHWTmAmFEuKJHrLZvVdRJ76Dr4KJ); local main
  ab1cafc50 remains untouched. A generic workspace alias was registered on the
  paired device without changing the other four project mappings.
- v0.1.7 branch adds bounded independent diagnostic priority with aging,
  single-agent recovery claims, two-way parallel local inspection batches,
  restart-persistent POSIX binary checkpoints, daily encrypted backup dedup,
  stage-specific soak failure diagnostics, and an idempotent workspace-init CLI.
- Targeted regressions 34/34, isolated general workspace tests 2/2, PostgreSQL
  isolation 21/21, daily backup synthetic encryption/dedup test passed.
- Separate Opera Browser Connector listing and reading worked; Termux loopback
  CDP refused connection. Native Opera connection is not verified.
- The existing 7h v0.1.6 soak is not a PASS: a sample failed at 10:16:13Z;
  subsequent checks recovered without observed worker restart. No corresponding
  warning/error/fatal count was returned by Vercel for that interval. Root cause
  not established; do not edit the running test or erase the failure.
- Production backup local service/credential/recipient/destination remain
  unconfigured. Fresh Google sign-in and two live accounts require owner
  interaction. Actual Android reboot and full live coverage remain unverified.
- No production schema/permissions, paid provider, marketplace or canonical
  deployment change is part of this candidate. Keep the active agent stable
  during the endurance test.

## Production backup and reliability candidate — 2026-12-13

- Live v0.1.6 remains active; staged v0.1.7 installation, upgrade/rollback and
  live second-account isolation passed. No canonical promotion was performed.
- Dedicated read-only TLS backup role, local encrypted production export of the
  approved 14 tables, SHA-256, isolated restore including RLS, daily dedup and
  supervised daily service verified. No production restore or credential in Git.
- Off-device copy and separate recovery-key custody remain outstanding.
- Strict local endurance produced network/response failures; no full seven-hour
  PASS yet. A separate supervised run retains all failure evidence.
- Consolidated v0.1.8 candidate includes the backup and soak fixes plus private
  backup integrity monitoring, verified external-volume copy, opt-in low-data
  polling and configurable admission floors. Exact integrated CI, a real external
  destination, physical reboot and final gated promotion remain separate.

- v0.1.8 adds a live account dashboard with visible-page-only 30-second refresh, session-epoch protection after logout, and a bounded 30-second default endurance request timeout. Focused dashboard/soak tests passed locally; the full local verify run was interrupted by the paired device becoming unresponsive, so GitHub CI is the authoritative full-suite gate.


## Multi-AI candidate — 2026-12-14

- Canonical production still uses v0.1.6 (dpl_CHWTmAmFEuKJHrLZvVdRJ76Dr4KJ).
  v0.1.8 has passed the earlier isolated Termux upgrade/rollback; the new
  Multi-AI build is a separate candidate, not an installed live agent.
- Added opt-in OAuth client policy and setup cards; new client identities remain
  disabled until private, real end-to-end consent and tool invocation pass.
  CI run 49222327264: security audit 55/55 passed; native Windows/macOS lifecycle
  and encrypted backup regression passed. The verify job failed on an obsolete
  source identifier assertion in the consent regression test. This change
  retains nonce/owner/expiry checks and verifies the actual multi-client guard.
- Added synthetic isolated database coverage for managed-client grant exchange,
  exact callback and client binding, disable behavior, and owner-scoped revocation.
  New CI must pass before claiming these additional checks have passed.
- The paired agent and Desktop Commander Vanessa are offline at this checkpoint;
  installed version and pending Android reboot/endurance cannot be verified.
  No production merge/promotion, new provider activation, or device restart.


## Private Portal v4 qualification — 2026-12-15

Reviewed runtime candidate: `9235706b9424c92575d8654581ca1f4014282aa7` (PR #11, stacked on #9 and #7).
Exact-source staged Production deployment `dpl_DtfQ8LEZm47TFwNPwzZ2ivqHbyjP` is READY.
Canonical alias still points to `dpl_4PBuHTmgmCZ53mrqNmmV13snKW6r`.
Do not promote or merge until every runtime gate below is verified.

### Verified evidence

- Exact candidate Linux verify, Windows package lifecycle, and encrypted synthetic
  backup/restore: [CI 49390777447](https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/49390777447).
  171 automated tests passed in the verify job; dependency audit had no findings
  at that execution. Native macOS was separately qualified, so a cancelled older
  macOS run is not an implementation failure.
- Exact candidate native Intel and ARM64 lifecycle:
  [CI 49402447697](https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/49402447697), both success.
- Additional terminal tenant/acknowledgement isolation:
  [CI 49403529827](https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/49403529827), 25/25
  checks on isolated PostgreSQL with synthetic accounts. This is not a real
  two-Google-account acceptance test.
- Staged Production exact-commit smoke: 12/12, exit 0; health ready, schema ready,
  Google start redirect, canonical OAuth issuer/resource, 190 scoped tools,
  anonymous tool calls denied. Actual public MCP resource v4 includes corrected
  extended-result operation/data validation. Domain challenge intentionally
  unconfigured for private distribution.
- Prior browser fixture: 16/16 across mobile and desktop with a synthetic MCP
  bridge; this is not ChatGPT host acceptance. Prior pilot shell sent a nonsecret
  command and response and returned the expected output; remote final exit code
  was not verified.
- Fresh local encrypted backup checksum and freshness verified on 2026-12-15.
  Separate off-device ciphertext copy and recovery-key custody are not verified.

### Reliability finding and remaining release gates

- Last strict canonical soak stopped after 34 successful samples, no recorded
  failed samples or restarts, but no final summary or exit code. Treat it as
  interrupted, not PASS. Root cause of process termination is unconfirmed.
- Pilot reconnect was blocked by a legacy PID-only supervisor lock. The worker
  PID returned ESRCH; the old supervisor PID returned EPERM and was not visible
  in the device's proc filesystem. Existing code deliberately fails closed on
  EPERM. Do not kill that PID, weaken lock ownership checks, erase a journal,
  or replay an uncertain job. The device recovery request was sent, but its
  final result was not verified. Both agents subsequently reported offline.
- Staging OAuth is intentionally bound to the canonical issuer and callback.
  A Google start redirect is not a completed sign-in. Complete the real
  authorized two-account validation without moving browser cookies or tokens
  between origins or changing the allowlist.
- Remaining: verify pilot recovery; resolve acknowledged session exit and
  secure handoff in the actual host; full strict candidate/runtime endurance;
  actual two-account acceptance; fresh verified off-device encrypted backup
  and separate recovery-key custody; reviewed rollback target; real ChatGPT
  private rendering/approval. Physical device reboot remains unverified.
- Preserve the existing private plugin visibility, auth, permissions, billing,
  paired projects, and canonical service. No promotion, merge, public listing,
  provider activation, or payment is part of this documentation update.

Decision: **NO-GO** pending the above real acceptance and recovery gates.
The staging build and CI evidence are valid; do not rerun passed tests merely
because an independent device or account gate is blocked.


### Later same-day verification (supersedes the incomplete runtime test above)

- Stale pilot supervisor lock preserved in a private recovery directory after
  checking the specific old PID, local process list, ownership, and absent
  journal. No foreign process signaled, no job replay. Both agents returned
  online; actual pilot direct-argv job succeeded with exit 0. PID-only lock
  ambiguity remains a fail-closed operational limitation; no implementation
  security checks were relaxed.
- Full real MCP pilot terminal lifecycle succeeded: start, command, nonsecret
  interactive response, stdin close, and final read with running=false,
  exitCode=0, no signal, complete untruncated output. Temporary pilot-only
  terminal opt-in was removed; restored worker was verified and both agents
  reported connected. This used the existing canonical MCP connector, not
  the staged v4 ChatGPT host.
- Local and existing tunnel noVNC tests: HTTP 200, WebSocket 101 and RFB greeting.
  Separate Opera Connector still timed out. No VNC restart or auth changes.
- New strict 7-hour monitor starts with a successful 15-second preflight
  and first successful sample. Scope: staged v4 health and initialize,
  canonical health and initialize, and restored local v0.1.8 pilot worker
  identity/connected state with terminal opt-in off. It does not prove a
  candidate-bound authenticated session, and no final result is available.
- A private off-device backup destination was created with owner-only
  permissions. Browser upload was not verified; the folder was still empty
  when checked. No database plaintext, recovery key, or credentials uploaded.
- Existing canonical rollback deployment is READY. Its alias remains
  unchanged. Do not treat its existence as a completed promotion/rollback
  drill for the new candidate.

Release decision remains **NO-GO** until the real candidate-bound OAuth and
two-account isolation, external backup and key custody, strict endurance,
secure handoff/host validation and remaining release gates are verified.


### Follow-up private qualification — 2026-12-15

- The restored pilot and stable agent both report online. The strict candidate
  monitor reached 8 successful samples at 11:21:55 UTC, with no recorded failure
  or restart and no final seven-hour summary yet.
- The separate Opera Connector successfully listed tabs and read the private
  Drive folder, but some later reads timed out. Existing local browser automation
  was reachable without opening a debug port or modifying authentication.
- An off-device upload bundle was prepared and reopened: 61,593 bytes,
  containing only the GPG ciphertext and manifest. Archive SHA-256
  c1df1d3621a12c7165b15f76de36bf5b970f7d9711aa8a4e684586272ccafed3.
  Local ciphertext checksum verified before and after packaging.
  A single upload to the owner-only private Drive folder was acknowledged,
  and the provider browser UI displayed "1 importation terminee" for the exact
  archive name. The separate Drive API search had not returned its file metadata
  or checksum. Treat off-device integrity/readback as pending, not PASS.
  Do not repeat the upload without reconciling the existing file.
- Staged deployment and existing rollback deployment remain READY with
  unchanged exact SHAs. PR #7/#9/#11 remain open; no merge or alias change.
- Real candidate OAuth/two-account acceptance, secure handoff and actual ChatGPT
  host rendering, complete strict endurance, external archive integrity and
  separate key custody remain release gates. The canonical callback and security
  policy have not been relaxed. No new persistent permission, billing, or
  production changes.


### Opera timeout diagnosis and recovery — 2026-12-15

- Local browser CDP responded in 1023, 82, and 37 ms. Existing local and remote
  noVNC routes both returned HTTP 200, WebSocket 101 and RFB greeting after
  repair. Xvnc service PID 25067 remained unchanged.
- Original connector wake helper returned timeout after 12.2 seconds.
  A separately tested version with seven bounded timeout constants adjusted
  returned exit 0: connector refresh succeeded, Operator 5.2.0 responded,
  service worker active. Installed the exact tested helper atomically with
  original checksum-verified backup and readback. No browser restart, no
  auth or permission changes, and no unrelated tabs closed.
- Actual Opera MCP list_tabs succeeded in 5.566 seconds and the private Drive
  accessibility tree was read in 26.272 seconds. A canonical landing-page
  accessibility request returned "No root node found" in 27.102 seconds.
  Therefore recovery works but complete timeout elimination is NOT proven.
- Available memory after repair was 265084 KiB, swap free 0 of 2293756 KiB.
  Resource pressure is a plausible contributor, not a proven exclusive
  root cause. Do not restart noVNC or terminate unrelated processes.
- Candidate monitor sample 12 at 11:42:26 UTC: 12 successes, no failures or
  restarts recorded, final seven-hour summary still absent.
- Drive UI continues to confirm the exact encrypted archive import completed;
  API search has not returned the file and the provider-ID read timed out.
  Off-device integrity and separate recovery-key custody are still unverified.

The exact candidate remains staged. No production promotion, merge, or
plugin visibility change was performed in this recovery.


### Off-device backup checksum verified — 2026-12-15

- Direct private Drive folder readback now returned exactly the previously
  uploaded archive, 61,593 bytes, created at 11:24:42 UTC. Separate provider
  file metadata confirms the intended parent folder, shared=false and an
  owner-only user permission. Provider SHA-256 exactly matches the locally
  verified archive: c1df1d3621a12c7165b15f76de36bf5b970f7d9711aa8a4e684586272ccafed3.
  Off-device ciphertext copy and integrity are therefore verified. No duplicate
  upload was performed. Keep recovery key custody and any required fresh
  isolated restoration as distinct acceptance gates. Historical production
  export and isolated restore of the approved 14 tables were verified on
  2026-12-13; do not represent that as a new restore of today's archive.
- Exact staged candidate remains READY (dpl_DtfQ8LEZm47TFwNPwzZ2ivqHbyjP,
  SHA 9235706b9424c92575d8654581ca1f4014282aa7); canonical alias still points
  to dpl_4PBuHTmgmCZ53mrqNmmV13snKW6r. Main remains 68267d46d7d15c5467a35bcd0a4fd9c24781364f.
- Earlier Opera restart preflight (12:33 UTC) ended with "Timeout - no response
  from device"; Opera's prior request also exceeded the connector's 30-second
  deadline. Both paired agents report offline. Remote device directory still
  labels Vanessa online, but its last-seen value is stale and a new lightweight
  read-only preflight has not yet returned. This is a device communication
  blocker, not evidence that the previous stale-lock failure has recurred.
  No browser restart, noVNC restart, agent state mutation or job replay was
  performed. Endurance final summary cannot currently be retrieved; last
  verified sample remains historical, not a completed seven-hour PASS.
- Remaining: restore actual device connectivity; controlled Opera-only restart
  after preflight and reverify agent/runtime/tunnel; strict candidate endurance
  final evidence; separate key custody/fresh isolated restore as required;
  real OAuth two-account acceptance and secure handoff; actual ChatGPT host
  rendering; review and gated merge/promotion plus post-promotion smoke.
  Do not weaken OAuth or terminal opt-in policy to obtain acceptance evidence.

Decision: **NO-GO**. Off-device archive integrity is no longer a blocker.
No production, billing, sharing, permission or secret changes were made.


### Exact resource real-browser qualification — 2026-12-15

- A separate QA-only branch `qa/v4-browser-acceptance-9235706` contains a
  reproducible headless Chromium acceptance harness and workflow. Final
  QA commit `5220764af039d7e85b2f54881efe4e3ece9687c5` passed
  [CI 49545731900](https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/49545731900).
  The test verifies the Git blob IDs of all three portal source modules
  against the exact candidate 9235706, independent of shallow checkout.
- Google Chrome 158.0.8127.88: mobile 390x844/light 28/28, desktop
  1280x900/dark 28/28. The artifact exact-v4-synthetic-browser-qa
  (ID 16882596745) includes screenshots and results JSON. Coverage includes
  official provider login/key destination, OTP no-new-challenge, local-only
  handoff, explicit manual-auth assertion not treated as proof, terminal
  approvals, invalid extended result rejection without replay, nonsecret
  command/reply, synthetic OTP/password/API key rejection, sensitive output
  masking, stdin close, exit code and cursor, horizontal overflow.
- The first QA run exposed an acknowledgement timing defect in the test
  harness; the second exposed a shallow Git history issue. Both corrections
  were limited to the QA harness. Candidate runtime is unchanged. These
  browser tests use a synthetic MCP host and synthetic jobs; they are not
  real ChatGPT host rendering, Google account consent or staged authenticated
  terminal acceptance.
- No device recovery is claimed: Desktop Commander Vanessa and both Mada
  agents reported offline during the execution. No restart, replay, merge,
  promotion, credential transfer or permission change was performed.
  Off-device archive checksum remains verified from the preceding checkpoint.

Release still NO-GO pending the distinct real-device, real OAuth/account,
host, recovery key custody and endurance gates. The new reproducible browser
qualification closes the exact-source synthetic UI evidence gap.


### Device reconnect and unresolved acknowledgement — 2026-12-15

- User restored Desktop Commander. Read-only preflight exited 0. Local main
  remains clean at 68267d46d7d15c5467a35bcd0a4fd9c24781364f.
  Canonical stable worker PID 12316 was connected. Existing pilot worker and
  supervisor PIDs returned ESRCH; journal absent. Normal v0.1.8 reconnect
  restored worker PID 28712 with terminal opt-in off and no replay.
- Strict target endurance was interrupted at 21/21 successful samples
  (last at 12:28:14 UTC), zero recorded failures/restarts, launcher absent;
  no final seven-hour summary. The cause of process termination is not proven.
- A single nonmutating pilot 'true' job was queued, then remained running:
  5a13961b-71d2-44f5-8df4-c4f2493f5471. New local evidence: runtime
  blocked at 14:21:03 UTC, absent worker lock and journal, repeated connection
  interrupted events and exact unresolved server job ID. This is not a
  confirmed command execution failure. Existing documented recover operation
  for that exact job was submitted after checking local effects and lock
  ownership; final acknowledgement not yet verified. Never replay the job.
- Opera still times out at the connector's 30-second deadline. Dedicated
  launcher includes --restore-last-session; session files present, 16 page
  targets observed. Download history database was locked; read-only temporary
  downloads tab's Runtime.evaluate and target closure timed out. Active
  transfer status and temporary tab closure therefore remain unverified.
  No forced browser or noVNC restart was performed. Stable noVNC service
  observed running; no new end-to-end tunnel result claimed.
- Prior exact-source Chromium 56/56, staged smoke 12/12, real canonical
  terminal test and verified private Drive ciphertext remain valid historical
  evidence. No promotion/merge or auth, billing, permission changes.

Recovery follow-up: exact recover command exited 1 after 29.05 seconds; no acknowledgement. Server job still running, pilot offline, stable agent online. Detailed recovery stderr was not retained; do not infer root cause or repeat blindly. Next attempt requires a fresh diagnostic. Release remains NO-GO.


### Recovery and PID identity reliability patch — 2026-12-15

- Canonical and staged agent completion source both scope recovery/probes to
  the authenticated agent and owner. The API is idempotent for an already
  settled exact recovery. Source review found that the manual CLI recover
  path originally performed only one completion request. This is a demonstrated
  reliability weakness, not a confirmed root cause of the real exit-1 incident.
- Isolated branch `fix/v4-bounded-recovery-9235706`, patch
  `df5391c07bd989e30f4a2af62d094a32bda78aa0`, adds an explicit, bounded
  probe-before-recovery retry (at most three attempts) and sanitized phase/status
  diagnostics. Permanent authentication, ownership and state errors are not
  retried; long Retry-After is respected. No poll, local execution or replay
  is performed by the recovery helper. Existing completion state is preserved.
  Targeted recovery/runtime regression: 14/14 PASS, audit PASS:
  https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/49565166753
- Follow-up patch `a0eea8b038cfd7dc232b76d97a7c1af9ff5d90b5` records
  independently readable Linux/Android process start ticks and/or boot identity
  with new lock leases. Only a verified mismatch can disambiguate PID reuse;
  unavailable identity, legacy lock and EPERM remain fail-closed. No process is
  signaled to reclaim an old lock. Targeted regression 18/18 PASS, zero skips,
  audit PASS:
  https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/49565558432
- Workflow-only follow-up `55820fe00e7ee7a466151f3121fad73a29ca97a0`
  starts full build/installer/Linux and native Windows/macOS lifecycle
  regression, run 49565888689. Results were not complete at this checkpoint;
  do not treat the new source as release-qualified until its required tests pass.
  The original staged candidate 9235706 is unchanged, and the new runtime
  patch has not been installed on any paired agent.
- New read-only device diagnostic call
  94a044ce-e991-4985-83f4-295ada774d09 ended in "Timeout - no response
  from device". Device listing reports online but last-seen is stale;
  both paired agents report offline. Exact job
  5a13961b-71d2-44f5-8df4-c4f2493f5471 remains running. Canonical Vercel
  runtime warning/error group queries for 14:17-14:26 UTC returned no groups;
  this does not establish why the recovery exited 1. No additional recovery
  mutation, forced restart or replay was attempted.
- Exact canonical alias verified unchanged:
  dpl_4PBuHTmgmCZ53mrqNmmV13snKW6r. No merge or promotion; no secrets,
  billing, permissions or plugin visibility changes.
- Earlier informal 16/16 graphic fixture claim is not supported by a retained
  successful execution and must not be used as release evidence. The later
  real Chromium 56/56 synthetic-host run 49545731900 is the independently
  verified graphical evidence; actual ChatGPT host acceptance remains separate.

Decision: NO-GO pending connected pilot qualification of the new patches,
complete regression, strict endurance, separate recovery-key custody and
fresh isolated restore, real OAuth/two-account/host acceptance, and gated
release. Preserve the verified external ciphertext checksum and prior exact
candidate results; do not redo unrelated passing checks.

Linux qualification follow-up: run 49565888689 job 152617858552 succeeded. Full build 182/182 tests, no skipped or failed tests; installer v0.1.8/190 tools, actual offline v0.1.3 -> v0.1.8 -> v0.1.3 rollback, configuration preserved; production dependency audit 0 vulnerabilities. Native matrix status at last checkpoint: regression=success; Native runtime regression (macos-15)=queued; Native runtime regression (windows-latest)=in_progress; Native runtime regression (macos-15-intel)=in_progress. This does not replace live pilot acceptance. Existing encrypted external archive readback still reports 61,593 bytes, matching SHA-256, owner only. No reupload or restore attempted. Device diagnostic timed out, so no live installation, restart, production activation or new endurance PASS.


### Live pilot patch and exact-job reconciliation verified — 2026-12-15

- Desktop Commander returned MADA_DEVICE_OK and UTC time 15:03:38.
  Preflight verified clean local main 68267d46d7d15c5467a35bcd0a4fd9c24781364f,
  exact original pilot blobs, intended paired ID, absent worker/supervisor locks
  and absent job journal. Native CI run 49565888689 now has four successful
  jobs (Linux, Windows, macOS Intel and ARM64).
- Installed only the three reviewed agent files from commit
  55820fe00e7ee7a466151f3121fad73a29ca97a0 on the existing v0.1.8 pilot.
  Original files preserved, syntax and exact Git blob hashes checked before
  atomic replacements and after reopening. Evidence directory
  ~/mada-pilot-patch-55820fe-enxxp8ld. Stable agent untouched.
- Explicit reconciliation of job 5a13961b-71d2-44f5-8df4-c4f2493f5471
  using patched CLI returned exit 0, acknowledgement in 10.29 seconds,
  zero stderr bytes. Server now reports failed/uncertain, not running.
  No replay; no claim that original command executed successfully.
  Pilot reconnected worker PID 17959 with process identity recorded and
  terminal opt-in false. Evidence ~/mada-pilot-recover-patched-yem737zg.
- Distinct nonmutating printf job a49587a2-0622-43a6-a7d8-f5d48d05f098
  succeeded with stdout MADA_PATCHED_PILOT_OK, exit 0, 75 ms execution.
  Both agents online at latest check. Real patched pilot recovery and
  subsequent command acceptance verified. Previous recovery failure's
  exclusive transport root cause is still not established.
- New strict 7-hour monitor ~/mada-patched-endurance-r8jtp2b7, launcher
  PID 19485, checks exact patched pilot files, same worker identity,
  opt-in disabled, canonical and prior-stage public health/initialize.
  Preflight PASS and endurance_running state verified. Final summary absent.
  This scope is not candidate-bound OAuth or endurance against a new
  server deployment built from the patched SHA.
- Opera list_tabs returned 16 tabs, approximately 28.6 s. Exact canonical
  page accessibility call still returned No root node found. Session files
  and restore flag verified. History database locked; temporary downloads
  page read could not establish active transfer status, temporary tab closed.
  No browser restart forced. Current local and remote noVNC both HTTP 200,
  WS 101, RFB true; Xvnc PID 8788 unchanged during checks.
- Backup ciphertext copy/checksum previously verified; fresh archive restore
  and separate recovery-key custody remain pending. Real OAuth/two-account,
  actual ChatGPT host, exact corrected staged deployment, complete endurance
  and conditional merge/promotion remain separate gates.

Decision: NO-GO production. Live pilot recovery blocker resolved at this
checkpoint, but no merge, promotion, credential transfer, auth weakening,
billing or permission changes.

## 2026-12-16 — Private release verification (UTC)

The 15 December run in ~/mada-patched-endurance-r8jtp2b7 ended at
15:13:59Z after 304 s with one pass and one failure. AssertionError was
recorded without a failing check. Network causation remains unproven.

Vercel reports preview dpl_93XHonzs4aWVK5jFm5WC7WqUcDBB at
55820fe00e7ee7a466151f3121fad73a29ca97a0 as READY, but GET /api/health
returned 503 with databaseConfigured, googleOAuthConfigured and schemaReady
false. No secrets copied. Canonical health ready and alias verified at
dpl_4PBuHTmgmCZ53mrqNmmV13snKW6r. PRs 7, 9 and 11 open, 9 and 11 drafts.

Both agents reported connected. Pilot PID 17959 passed identity, patched
file hashes and disabled terminal checks. Diagnostic run started 03:06:03Z
in ~/mada-pilot-strict-005yji8o, monitor PID 7550. First sample passed.
Each failed attempt closes separately with an error location, followed by
bounded backoff up to four attempts total. Never aggregate elapsed times.
This checks patched pilot plus canonical and previous stage 9235706, not
the new Preview. No final PASS recorded at this checkpoint.

NO-GO pending exact staged runtime qualification, real two-account OAuth
and ChatGPT UI checks, separate key custody, authorized isolated restore
and remaining release gates. No promotion or merge.

## 2026-12-16 — Isolated recovery and Preview configuration

- Local encrypted archive selected by latest mtime, 72539 bytes, SHA-256
  0102e694bd537d3a9009f5284abbe3b4e6d31fd8c46ef026e055e7fddde2e51f.
  Manifest and decryption verified. The initial isolated restore lacked the
  role referenced by backup policies. In an empty PostgreSQL 18 cluster
  with TCP disabled and private socket, create mada_production_backup as
  NOLOGIN NOSUPERUSER NOBYPASSRLS before restoring without owner or ACL.
  Atomic restore passed for all 14 approved tables, 8 nonempty, 14 backup
  policies and no unvalidated constraints. Cluster stopped and removed.
  Local result reopened at ~/mada-restore-ar2wx200/result.json. This test
  excludes remote Drive retrieval and exact production owners/ACLs.
  Keyring and passphrase remain on the same device. Independent custody
  remains unverified. No backup upload or production write.
- Dedicated empty Preview database initialized from schema.sql at 55820fe
  (15 tables). Runtime login has no admin, CREATEDB, CREATEROLE or BYPASSRLS.
  Corrected the branch-only base URL and requested Preview redeployment
  dpl_GpJRJFUXBiUZxzNhQ1j7iCDNWxBN from the same commit. Database credential
  binding and dedicated Google OAuth remain pending.
- Real MCP tools/list and resources/read returned 190 entries on each host,
  secure interaction v1 on canonical and v4 on Preview. No password input.
  ChatGPT rendering, account isolation and promotion remain unverified.

## 2026-12-16 — Corrected Preview database verified

- User approved the isolated Neon binding. Sensitive Preview-only variable
  verified on fix/v4-bounded-recovery-9235706. Vercel deployment
  dpl_E5miAKQwRdyAJmC9Han7bM5LZ91k at 55820fe00e7ee7a466151f3121fad73a29ca97a0
  is READY. Its /api/health reports databaseConfigured=true, schemaReady=true
  and googleOAuthConfigured=false (HTTP 503). No production credential reused.
  Canonical is still dpl_4PBuHTmgmCZ53mrqNmmV13snKW6r.
- Previous pilot monitor stopped after 12 successful samples in attempt 1
  (3669.14 seconds to failure). Runtime reconnecting at identity check on
  all four failed attempts, PID 17959. Underlying transport cause unproven.
- ~/mada-v4-ready-gez7reu6 PID 18621 now waits for pilot, canonical and
  Preview health/initialize before counting any attempt, up to 24 hours
  per preflight. Waiting on stage-health HTTP 503 at 08:06 UTC. No PASS.
  Confirm exact deployment parity across the entire run before accepting.
- OAuth callback for dedicated preview web client:
  https://mada-commander-public-mcp-git-fix-v4-bounded-reco-b61fca-nanou3.vercel.app/oauth/google/callback
  Google Cloud selected a different project. No changes made there.
  Two-account/real ChatGPT testing, custody and release gates remain open.

## 2026-12-16 — 14:43 UTC private release checkpoint

- Local main 68267d4 clean. PRs 7, 9 and 11 open. Run 49565888689
  regression, Windows, macOS Intel and ARM jobs success. No merge.
- Production still dpl_4PBuHTmgmCZ53mrqNmmV13snKW6r, HTTP 200.
  Preview dpl_E5miAKQwRdyAJmC9Han7bM5LZ91k at 55820fe, HTTP 503,
  DB and schema ready, Google OAuth false. No credential copying.
- Pilot 17959 absent, runtime stale. Verified patched file hashes, no
  live lock owner or pending journal before launching existing supervisor.
  Supervisor 7730, worker 7869, both agents connected. Pilot terminal
  opt-in off and no remaining job journal after the checks.
- 4f160718-b0bc-4a21-80c9-8b3cf30d8d6c Android SDK discovery succeeded.
  47028267-9a69-42ad-8371-5d3acc131a29 real pilot shell file creation,
  search, Git, Python, C compile/run, WAV, H264, child pipes. PNG initially
  failed from multiple frames targeting one filename. Single-frame retry
  b60bf4b2-09af-4264-9e1f-9f80e1f8b935 verified PNG 64x64, local transfer
  continuation, Node execution and staged fixture diff. These are shell
  checks, not native tool, APK or interactive terminal acceptance.
- Previous 18621 absent, last preflight 08:14 UTC. No counted attempts.
  New isolated monitor ~/mada-v4-ready-1nnnq2hj PID 9017 in preflight,
  HTTP 503. No duration credited. Follow-up scheduled. Require immutable
  deployment evidence across 25200s. No cause assigned to process loss.
- Latest local backup manifest rechecked OK, matching restored archive.
  Approved 14-table inventory excludes mada_papi_attempts present in Neon.
  Coverage for that table and independent recovery-key custody unverified.
- Plugin USER PRIVATE 1.0.1. Connection help returned text. Actual v4 host,
  two-account login and remaining gates still pending. NO-GO.

### ChatGPT connector inventory (190 bindings, grouped by prefix)

Only android_sdk_status and run_shell succeeded as pilot jobs above.
Listing is not execution proof for other tools.

- agent (1) — `agent_status`
- ai (10) — `ai_audio_transcribe`, `ai_image_edit`, `ai_image_generate`, `ai_job_cancel`, `ai_job_status`, `ai_music_generate`, `ai_provider_status`, `ai_text_generate`, `ai_video_generate`, `ai_voice_generate`
- android (12) — `android_aab_info`, `android_apk_contents`, `android_apk_info`, `android_apk_verify`, `android_build_apk`, `android_gradle_inventory`, `android_manifest_info`, `android_manifest_security`, `android_project_analyze`, `android_project_create`, `android_resource_inventory`, `android_sdk_status`
- artifact (2) — `artifact_copy`, `artifact_list`
- audio (12) — `audio_channels`, `audio_convert`, `audio_cut`, `audio_denoise`, `audio_extract`, `audio_fade`, `audio_info`, `audio_mix`, `audio_normalize`, `audio_resample`, `audio_speed`, `audio_volume`
- binary (9) — `binary_checksum`, `binary_download_chunk`, `binary_download_close`, `binary_download_start`, `binary_upload_append`, `binary_upload_cancel`, `binary_upload_finish`, `binary_upload_start`, `binary_upload_status`
- browser (14) — `browser_accessibility`, `browser_click`, `browser_console`, `browser_fill`, `browser_network`, `browser_preview_close`, `browser_preview_start`, `browser_preview_status`, `browser_responsive_test`, `browser_screenshot`, `browser_scroll`, `browser_select`, `browser_snapshot`, `browser_viewport`
- checksum (1) — `checksum`
- click (1) — `click`
- cloud (2) — `cloud_config_inventory`, `cloud_config_validate`
- code (19) — `code_call_hierarchy`, `code_completions`, `code_complexity`, `code_dependency_graph`, `code_diagnostics`, `code_document_highlights`, `code_export_symbols`, `code_fix_preview`, `code_format_preview`, `code_hover`, `code_implementation`, `code_imports`, `code_index`, `code_outline`, `code_parse`, `code_rename_preview`, `code_signature_help`, `code_type_definition`, `code_unused_symbols`
- connection (1) — `connection_help`
- copy (1) — `copy_file`
- db (8) — `db_export_csv`, `db_migration_apply`, `db_query`, `db_query_plan`, `db_session_close`, `db_session_start`, `db_table_info`, `db_table_list`
- edit (1) — `edit_block`
- file (1) — `file_info`
- find (1) — `find_references`
- go (1) — `go_to_definition`
- history (1) — `history`
- image (10) — `image_compress`, `image_convert`, `image_crop`, `image_flip`, `image_grayscale`, `image_info`, `image_ocr`, `image_resize`, `image_rotate`, `image_thumbnail`
- job (1) — `job_status`
- list (1) — `list_projects`
- mcp (3) — `mcp_call`, `mcp_integrations`, `mcp_tools`
- mkdir (1) — `mkdir`
- move (1) — `move_file`
- opera (4) — `opera_action`, `opera_navigate`, `opera_status`, `opera_tabs`
- pdf (2) — `pdf_create`, `pdf_info`
- process (3) — `process_list`, `process_status`, `process_stop`
- project (1) — `project_analyze`
- read (2) — `read_chunk`, `read_many`
- run (4) — `run_command`, `run_diagnostics`, `run_shell`, `run_task`
- search (4) — `search_list`, `search_more`, `search_start`, `search_stop`
- semantic (1) — `semantic_references`
- software (14) — `software_binary_info`, `software_build_inventory`, `software_c_build`, `software_c_check`, `software_cpp_build`, `software_cpp_check`, `software_jar_info`, `software_java_build`, `software_java_check`, `software_python_check`, `software_python_imports`, `software_rust_build`, `software_rust_check`, `software_wasm_build`
- support (1) — `support`
- system (4) — `system_cpu_info`, `system_disk_usage`, `system_memory_info`, `system_shell_inventory`
- terminal (4) — `terminal_close`, `terminal_input`, `terminal_read`, `terminal_start`
- toolchain (1) — `toolchain_capabilities`
- usage (1) — `usage`
- video (9) — `video_convert`, `video_cut`, `video_info`, `video_merge`, `video_mute`, `video_resize`, `video_rotate`, `video_speed`, `video_thumbnail`
- web (10) — `web_accessibility_audit`, `web_asset_check`, `web_bundle_inventory`, `web_headers_audit`, `web_html_validate`, `web_link_check`, `web_manifest_info`, `web_route_inventory`, `web_seo_audit`, `web_site_package`
- workflow (6) — `workflow_cancel`, `workflow_report`, `workflow_run`, `workflow_start`, `workflow_status`, `workflow_step`
- workspace (3) — `workspace_list`, `workspace_read`, `workspace_write`
- write (1) — `write_chunk`

## 2026-12-16 — OAuth Preview deployment

- Branch-scoped sensitive OAuth settings saved and verified. Preview
  dpl_BueCPLed27bPkNiZu1CCRm1UyKfk READY from 55820fe00e7ee7a466151f3121fad73a29ca97a0.
  Alias and immutable /api/health both HTTP 200, ready and schema ready.
  Google start 302 to accounts.google.com with Preview client, exact
  callback and state. Anonymous agent list and jobs both rejected (401).
  No signed-in Preview users at last check. End-to-end callback and
  two-account validation remain pending.
- After device unavailability the previous monitor and pilot were absent.
  Patched pilot restarted after hash and journal checks, PID 23730.
  Guarded launch job 3ad59db3-249b-4d63-9259-977af0061fd7 exit 0,
  monitor PID 29893 in ~/mada-v4-restart-_nc92fym checks immutable
  deployment as well as branch and canonical. Launch alone is not PASS.
- Production unchanged at dpl_4PBuHTmgmCZ53mrqNmmV13snKW6r. No merge.
