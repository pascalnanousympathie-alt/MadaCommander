#!/usr/bin/env bash
# Dedicated Mada tables only. Credentials are resolved by libpq service config.
# No plaintext dump is written to disk. No production writes or restores.
set -euo pipefail
umask 077
die(){ printf '%s\n' "$1" >&2; exit 1; }
[[ "${MADA_BACKUP_CONFIRM:-}" == YES ]] || die 'Explicit backup confirmation required.'
service="${MADA_BACKUP_SERVICE:-}"
database="${MADA_BACKUP_DATABASE:-}"
recipient="${MADA_BACKUP_GPG_RECIPIENT:-}"
destination="${MADA_BACKUP_DIR:-}"
mode="${MADA_BACKUP_MODE:-production}"
[[ "$service" =~ ^[A-Za-z0-9_-]{1,80}$ && "$database" =~ ^[A-Za-z0-9_-]{1,80}$ ]] || die 'Configure the reviewed dedicated libpq service and database.'
[[ "$recipient" =~ ^[0-9A-Fa-f]{40}$ || "$recipient" =~ ^[0-9A-Fa-f]{64}$ ]] || die 'Exact backup encryption recipient fingerprint required.'
[[ "$destination" == /* && -d "$destination" && ! -L "$destination" ]] || die 'Private absolute backup directory required.'
python -I - "$destination" <<'PY' || die 'Backup directory must be owner-only and not a symbolic path.'
import os,sys,stat
p=sys.argv[1]
s=os.lstat(p)
assert stat.S_ISDIR(s.st_mode) and s.st_uid==os.getuid() and not s.st_mode&0o077
assert os.path.realpath(p)==p
PY
[[ "$mode" == production || "$mode" == fixture ]] || die 'Unknown backup mode.'
if [[ "$mode" == fixture ]]; then
 [[ "$service" == mada_fixture_local && "$database" == mada_fixture ]] || die 'Fixture mode is local synthetic data only.'
 conn="service=$service sslmode=disable"
else
 conn="service=$service sslmode=verify-full"
fi
export PGCONNECT_TIMEOUT=10
metadata=$(timeout 20 psql -X -w -At -v ON_ERROR_STOP=1 --dbname="$conn" -c "SELECT current_database() || '|' || (to_regclass('public.mada_public_users') IS NOT NULL AND to_regclass('public.mada_public_agents') IS NOT NULL AND to_regclass('public.mada_public_jobs') IS NOT NULL AND to_regclass('public.mada_monthly_usage') IS NOT NULL)::text || '|' || (inet_server_addr() IS NULL OR inet_server_addr() <<= inet '127.0.0.0/8' OR inet_server_addr() = inet '::1')::text" 2>/dev/null) || die 'Database authentication or schema preflight failed.'
[[ "$metadata" == "$database|true|"* ]] || die 'Database identity or dedicated Mada schema did not match.'
if [[ "$mode" == fixture && "$metadata" != "$database|true|true" ]]; then die 'Fixture database must be local.'; fi
# Production inventory is fixed to the reviewed schema version; fail on drift.
script_dir=$(cd -- "$(dirname -- "$0")" && pwd -P)
tables=(--table='public.mada_*')
production_preflight(){
 local actual expected role_result
 expected=$(cat "$script_dir/backup-tables-v1.txt")
 actual=$(timeout 20 psql -X -w -At -v ON_ERROR_STOP=1 --dbname="$conn" -c "SELECT 'public.'||c.relname FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND left(c.relname,5)='mada_' ORDER BY c.relname COLLATE \"C\"" 2>/dev/null) || die 'Backup inventory query failed.'
 [[ "$actual" == "$expected" ]] || die 'Backup inventory drift: review approved Mada tables before exporting.'
 role_result=$(timeout 20 psql -X -w -At -v ON_ERROR_STOP=1 --dbname="$conn" -f "$script_dir/backup-production-preflight.sql" 2>/dev/null) || die 'Backup role/RLS check failed.'
 [[ "$role_result" == BACKUP_ROLE_RLS_OK ]] || die 'Backup role or RLS visibility policy rejected.'
}
if [[ "$mode" == production ]]; then
 production_preflight
 mapfile -t approved < "$script_dir/backup-tables-v1.txt"
 [[ "${#approved[@]}" -eq 14 ]] || die 'Approved inventory invalid.'
 tables=()
 for name in "${approved[@]}"; do
  [[ "$name" =~ ^public\.mada_[a-z_]+$ ]] || die 'Invalid approved table name.'
  tables+=(--table="$name")
 done
fi
# Only the explicitly selected key is used; no automatic remote key lookup.
gpg --batch --no-auto-key-retrieve --list-keys "$recipient" >/dev/null 2>&1 || die 'Encryption recipient is unavailable in the local keyring.'
tmp=$(mktemp -d "$destination/.mada-backup.XXXXXXXX")
cleanup(){ if [[ -n "$tmp" && -d "$tmp" ]]; then rm -f "$tmp/mada.dump.gpg" "$tmp/manifest.sha256"; rmdir "$tmp" 2>/dev/null || true; fi; }
trap cleanup EXIT
if ! timeout 900 pg_dump -w --dbname="$conn" --format=custom --strict-names --enable-row-security --inserts "${tables[@]}" --lock-wait-timeout=10000 2>/dev/null | timeout 900 gpg --batch --no-auto-key-retrieve --trust-model always --recipient "$recipient" --encrypt > "$tmp/mada.dump.gpg" 2>/dev/null; then die 'Encrypted database export failed; no partial backup published.'; fi
[[ -s "$tmp/mada.dump.gpg" ]] || die 'Empty encrypted backup.'
if [[ "$mode" == production ]]; then production_preflight; fi
(cd "$tmp" && sha256sum mada.dump.gpg > manifest.sha256 && sha256sum -c manifest.sha256 >/dev/null)
stamp=$(date -u +%Y%m%dT%H%M%SZ)
suffix="${tmp##*.}"
final="$destination/mada-$stamp-$suffix"
[[ ! -e "$final" ]] || die 'Backup destination already exists.'
mv "$tmp" "$final"
tmp=""
printf 'ENCRYPTED_BACKUP_OK %s\n' "${final##*/}"
