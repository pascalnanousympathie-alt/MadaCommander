# Private runtime operations (v0.1.7 candidate)

Marketplace identity verification, challenge, publication, and live billing remain deferred.
Keep the canonical production deployment and previous rollback until the candidate's CI,
tenant isolation, exact-release smoke and paired-agent checks pass.

## Tasks and transfers

The authenticated Devices page displays only the latest 50 owned job metadata records.
It does not return commands, parameters, output bodies or local errors. A queued job can
be cancelled; a running or foreign job cannot. The database update competes atomically
with job claim. The owner may raise or reset priority of queued fixed read-only diagnostics
(git_status, toolchain, inventory). Jobs waiting at least two minutes are selected first,
then high priority, then FIFO; dependent write, terminal and transfer jobs are not
reprioritized. Each agent retains a single claimed job, including legacy poll clients.
A JSON QA plan can explicitly select "mode":"parallel" for independent bounded
inspection operations. workflow_run executes at most two concurrently in each batch
and at most three per call, retaining plan order in evidence. If either fails,
no later batch starts. The default is serial, and arbitrary parallel writes or
multiple worker processes are not enabled.

Binary transfers retain their existing opt-in, owner isolation, size/format and SHA-256
gates. A lost upload response can be retried at the same offset: only identical already
committed bytes are acknowledged and the offset never advances twice. Query upload status
to resume. For the paired POSIX worker (including Termux), binary checkpoints are
stored only in its existing private state directory, bound by a hash of server origin,
agent, project and canonical workspace root. At most two transfers, 256 MiB each, can
remain for the existing 30-minute sliding TTL. Each acknowledged chunk is synced before
the atomic metadata commit. On restart, a bounded uncommitted tail is truncated to the
last acknowledged offset; an exact replay is safe. Download snapshots are verified
again before use. Invalid or unknown private state blocks recovery rather than exposing
or deleting unrelated files. Opt-in is still required; Windows retains in-memory mode.
Expired state is cleaned on access or by the active worker timer. If publication itself
was interrupted, inspect the destination; never overwrite it automatically. Recovery
was exercised across separate worker processes; a physical Android reboot is not yet
validated.

## Termux releases and browser

Use update check/stage, then the locally confirmed apply/rollback command after stopping
only the Mada agent and reconciling outstanding jobs. Archive downloads have a finite
180-second deadline and the existing size/digest and HTTPS restrictions. With Termux
Python available, the installer verifies and extracts a bundled archive offline into a
private same-filesystem staging directory, rejecting traversal, links, special files,
unsafe modes and invalid package metadata. It verifies the CLI before swapping the
installation directory and retains the preceding directory for recovery. Python absent:
the existing npm installer remains, with a longer bounded Termux timeout.
A device interruption between directory renames may still require manual recovery from
the retained private directory and cached archive; do not blindly start a missing package.
Do not remove retained rollback files until the new agent and jobs are verified.

On Termux where the regular Chromium launcher times out, the explicitly configured
local headless_shell can implement the 14 private website QA operations without exposing
a CDP port. Keep the existing private-profile sandbox and local opt-in. This does not
connect the user's native Opera browser or enable arbitrary public browsing.

## Monitoring and endurance

The existing canonical read-only runtime canary is scheduled every four hours after
merge to the default branch, subject to GitHub scheduling and repository settings.
Inspect failed workflow runs or enable normal GitHub notifications; no new paid service.
For bounded live checks on the paired phone, run:
```sh
node scripts/soak-runtime.mjs --duration-seconds 25200 --interval-seconds 300 --termux-agent yes
```
The script logs time, pass/fail counts and observed worker PID changes, with a
final summary. New failures identify the stage and bounded HTTP status, not raw errors
or response bodies. Earlier log evidence is retained, including failures. A started session is not a passed seven-hour test. Android suspension,
network loss or process termination can prevent a full result. The actual Termux reboot
test still requires an authorized device restart; checking boot scripts is not a reboot.

## Encrypted logical backup

The script scripts/backup-postgres.sh exports only dedicated public.mada_* tables via
a reviewed libpq service; it performs no production writes. TLS verify-full is required
for production. It uses an already configured local GPG encryption-recipient fingerprint
and a private directory outside any Git repository. The compressed pg_dump stream is
encrypted without storing a plaintext dump; a SHA-256 manifest accompanies the ciphertext.

Required local environment: MADA_BACKUP_CONFIRM=YES, MADA_BACKUP_SERVICE (dedicated
libpq service name), MADA_BACKUP_DATABASE (expected database), MADA_BACKUP_GPG_RECIPIENT
(exact fingerprint), MADA_BACKUP_DIR (private absolute directory). Configure authentication
through the secure local libpq service/credential mechanism; never place database
passwords or private GPG keys in a repository, command transcript or chat.
Keep a tested recovery key separately from the encrypted backup; copy ciphertext
off-device only to an authorized private destination. The script's fixture mode is
limited to the named local synthetic database. No production backup schedule may be
claimed active until the real secure connection, key, destination and first backup
have been verified. For a locally configured scheduler, invoke
`python -I scripts/backup-daily.py --once` with both MADA_BACKUP_CONFIRM=YES and
MADA_BACKUP_SCHEDULE_CONFIRM=YES. It takes an exclusive local lock, verifies the
encrypted archive and its digest, and atomically records the UTC day only after
success. Repeated invocation that day verifies the existing archive instead of
duplicating it. An interruption before the success marker may leave an additional
verified archive; no automatic deletion. Use --check for local configuration presence
only. Schedule only after real authentication, first backup and recovery are verified.
Restore only into an isolated database for testing; review role,
ACL, RLS, extension and cloud configuration separately before any actual recovery.

## Previous v0.1.6 baseline evidence and outstanding gates

- Independent v0.1.5 canonical deployment remains active, and the legacy Vercel auto
  project is paused; LudoMada cleanup PR #269 merged after its three checks passed.
- New dashboard and transfer tests passed; PostgreSQL tenant-isolation suite 19/19.
- Offline installer tested against the digest-verified real cached v0.1.5 archive
  in an isolated directory; traversal/link/invalid CLI tests pass.
- Synthetic PostgreSQL encrypted backup restored and retained the fixture quota.
- Short soak completed 2/2; long endurance needs its final log.
- Fresh Google sign-in, real two-account production checks, native Opera, reboot,
  production backup and full per-tool live coverage are not marked complete.

## v0.1.7 candidate evidence and scope

- Fixed read-only diagnostic priority and single-agent claims; no database schema migration.
- Explicit two-inspection parallel QA batches, with serial default.
- Durable POSIX binary transfer checkpoints; no opt-in expansion or new tool names.
- Daily backup runner successfully created and reverified a single encrypted synthetic
  archive on the same UTC day. Production connection/recipient and an authorized
  off-device backup destination remain unconfigured; no production backup scheduled.
- 21/21 isolated PostgreSQL tests including owner-scoped priority, anti-starvation
  and single running job. Real dropped TCP reconnect and separate-process transfer
  checkpoint recovery passed. See PR checks for complete exact-commit regressions.
- Keep live v0.1.6 and its running soak unchanged until the new candidate passes CI
  and the operator can safely complete the gated rollout. Native Opera CDP local
  port 9223 remains unavailable; the separate Opera Browser Connector could list
  tabs and read a page. Do not expose a debug port. Fresh Google sign-in and a second
  real account still require the operator's own login/consent.

## General workspace (no fixed Git project)

The local owner can run `mada-commander workspace-init` once. It creates an
owner-only MadaWorkspace folder under the user's home and registers the generic
alias `workspace`. It is idempotent and refuses to remap an existing alias or use
a symlink. Use this alias for unrelated documents, software, new repositories,
scripts, tests, builds and folders. No Git repository or separate alias is
required for each nested task. Existing aliases remain unchanged. To use a
different existing local directory, explicitly authorize it with the existing
project-add command. A paired account still selects its own agent and alias;
these are routing identifiers, not a whitelist of allowable types of work.
The direct-argv and full-shell tools retain their existing capabilities. Shell
commands run with the local OS user's privileges; the working directory is
not an OS sandbox. Never request secrets, grant root, open a remote debug port
or use another account's data. Authentication, quota, bounded execution,
safe file operations and user authorization remain required.

## v0.1.8 reliability candidate (not promoted)

The consolidated candidate includes the reviewed fixed backup inventory/RLS and strict
soak diagnostics changes. The previous v0.1.7 artifact remains immutable; the new
candidate uses version 0.1.8. No additional tools, privileges, schema changes,
provider opt-ins or production promotion are introduced.

- Local production backup of the approved 14 Mada tables, encrypted archive SHA-256,
  isolated PostgreSQL restore and daily dedup were verified on 2026-12-13.
  The local daily supervisor is registered. Do not claim an off-device copy until verified.
- Run `python -I scripts/backup-ops.py --root "$HOME/MadaBackups" --status` for bounded
  local integrity/freshness evidence. The `--monitor --notify` variant records an
  owner-only status and submits a local Termux notification on a state transition
  or unsuccessful notification retry. Notification submission does not prove display.
  A 30-hour maximum age covers daily scheduling with a short grace period.
- For an explicitly authorized private external mount, run
  `python -I scripts/backup-ops.py --root "$HOME/MadaBackups" --copy --destination /absolute/private/mount --confirm`.
  It requires a distinct filesystem, copies only ciphertext and checksum, verifies
  the destination, refuses overwrite and is idempotent for an identical copy.
  A separate filesystem alone does not prove geographic/off-device independence;
  confirm the mount's actual storage and keep the recovery key separately under
  owner control. An interrupted partial copy requires manual review, not overwrite.
- Optional local agent environment `MADA_LOW_DATA_MODE=1` changes the normal
  polling interval from 15 to 30 seconds; heartbeat and backoff remain unchanged.
  `MADA_MIN_FREE_RAM_MIB` (32..4096) and `MADA_MIN_FREE_DISK_MIB` (16..65536)
  configure only higher admission floors. Invalid explicit limits or unavailable
  required measurements block new job claims. Linux/Android uses MemAvailable when
  accessible. The local resources/doctor output reports the measurement and limits.
- Existing automatic reconnect, job journal, watchdog and installer rollback remain.
  An uncertain non-idempotent job is never automatically replayed. Keep auth
  rejection, quota, RLS and audit behavior unchanged. No physical reboot is implied
  by startup-definition tests. Never restart the live agent merely to finish a report.
- Long endurance remains a separate strict gate; any failed sample or worker restart
  fails that run. Do not discard historic failures.


### v0.1.8 dashboard and network tolerance

- The Devices page shows account-scoped connected/offline agent counts and queued, running, succeeded and failed job counts. It refreshes every 30 seconds only while signed in and the page is visible. Hiding the page pauses polling; returning refreshes immediately. Session-epoch checks discard late responses after logout or account changes. It never exposes job inputs, outputs, tokens or local file paths.
- The strict endurance canary defaults to a 30-second per-request timeout (bounded 5–60 seconds), configurable with `--request-timeout-ms`. It does not retry, forgive or remove a failed sample. The timeout only accommodates slower mobile connections; the final gate still requires zero failed samples and zero agent restarts.

### Multi-client MCP onboarding (private candidate)

The homepage adds branded setup cards for ChatGPT, Claude Web/Desktop, Claude Code,
Codex, Cursor, VS Code/Copilot, Gemini CLI, Windsurf/Cascade and other MCP clients.
All instructions identify the canonical service, not an unauthenticated preview.
Setup or install links do not imply an enabled OAuth client or completed connection.

Existing ChatGPT behavior remains the default. Additional CIMD identities are
opt-in via `MADA_OAUTH_ADDITIONAL_CIMD_CLIENTS` (comma-separated exact keys
`claude,claude-code,codex`, also requiring the existing `MADA_OAUTH_CIMD_ENABLED`).
Only fixed published additional-client metadata URLs are fetched; no arbitrary URL,
redirect following or open dynamic registration is introduced. Claude web uses its
exact HTTPS callback; native clients use a published loopback callback template
on the same host and path with a valid port. PKCE S256, state, resource and user
consent remain mandatory. Disable a new client key to block its new and existing
token use; revoke its grant from Connected applications before removing configuration.

For clients supporting a pre-registered public OAuth client ID, the operator may
configure `MADA_OAUTH_MANAGED_CLIENTS_JSON` as a bounded JSON array of records
`{clientId:"mada-client-example",name:"Example",redirectUris:["https://client.example/callback"]}`.
These are example identifiers, not active registrations. Each redirect is exact,
no client secret or shared bearer token is published, and invalid configuration
fails closed. Remove the record to disable that managed identity. A client that
only supports dynamic registration needs further integration, not a bypass.

Do not enable new providers in production until their current metadata and actual
callback have been inspected, their own Google consent and token flow passed in a
separate private environment, and cross-account/client isolation, refresh,
revocation and tool admission have been tested. Do not publish the ChatGPT plugin,
reuse production credentials in Preview, or change quotas/billing as part of this UI.

References:
- https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
- https://learn.microsoft.com/entra/agent-id/client-id-metadata-documents
- https://code.claude.com/docs/en/mcp
- https://learn.chatgpt.com/docs/extend/mcp
- https://cursor.com/docs/mcp
- https://code.visualstudio.com/docs/agent-customization/mcp-servers
- https://geminicli.com/docs/tools/mcp-server/
- https://docs.devin.ai/desktop/cascade/mcp
- Brand SVG paths: Simple Icons (CC0 artwork; third-party trademarks remain their
  owners' marks), commit 5a24a8d9a23d62363d58df84e54682efb53eaa7c; OpenAI glyph from Simple Icons tag 13.0.0.
  Locally embedded, with no external asset fetch or claim of affiliation.
