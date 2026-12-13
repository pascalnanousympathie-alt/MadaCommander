# Private runtime operations (v0.1.6 candidate)

Marketplace identity verification, challenge, publication, and live billing remain deferred.
Keep the canonical production deployment and previous rollback until the candidate's CI,
tenant isolation, exact-release smoke and paired-agent checks pass.

## Tasks and transfers

The authenticated Devices page displays only the latest 50 owned job metadata records.
It does not return commands, parameters, output bodies or local errors. A queued job can
be cancelled; a running or foreign job cannot. The database update competes atomically
with job claim. Queue execution remains serial on each agent to protect workspace state.
Do not infer a safe parallel-write implementation from the dashboard.

Binary transfers retain their existing opt-in, owner isolation, size/format and SHA-256
gates. A lost upload response can be retried at the same offset: only identical already
committed bytes are acknowledged and the offset never advances twice. Query upload status
to resume during the live transfer session. Sessions still expire and do not survive a
worker restart; no promise of permanent or cross-reboot resume.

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
The script logs only time, pass/fail counts and observed worker PID changes, with a
final summary. A started session is not a passed seven-hour test. Android suspension,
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
have been verified. Restore only into an isolated database for testing; review role,
ACL, RLS, extension and cloud configuration separately before any actual recovery.

## Current evidence and outstanding gates

- Independent v0.1.5 canonical deployment remains active, and the legacy Vercel auto
  project is paused; LudoMada cleanup PR #269 merged after its three checks passed.
- New dashboard and transfer tests passed; PostgreSQL tenant-isolation suite 19/19.
- Offline installer tested against the digest-verified real cached v0.1.5 archive
  in an isolated directory; traversal/link/invalid CLI tests pass.
- Synthetic PostgreSQL encrypted backup restored and retained the fixture quota.
- Short soak completed 2/2; long endurance needs its final log.
- Fresh Google sign-in, real two-account production checks, native Opera, reboot,
  production backup and full per-tool live coverage are not marked complete.
