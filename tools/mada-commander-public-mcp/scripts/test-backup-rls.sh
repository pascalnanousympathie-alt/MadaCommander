#!/usr/bin/env bash
set -euo pipefail
umask 077
# Local synthetic fixture only. Never use a production database or recovery key.
q=$(cd "$(dirname "$0")/.." && pwd -P)
fixture=$(mktemp -d)
chmod 700 "$fixture"
unset PGPASSWORD PGHOST PGHOSTADDR PGPORT PGUSER PGDATABASE PGOPTIONS PGSSLMODE PGSERVICE PGSERVICEFILE PGPASSFILE

echo "FIXTURE=$fixture"
port=$(python -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
mkdir -m 700 "$fixture/socket" "$fixture/backups"
initdb -D "$fixture/pg" -U qa_admin -A trust --no-locale >"$fixture/init.log" 2>&1
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$fixture/pg/server.key" -out "$fixture/pg/server.crt" -days 1 -subj '/CN=localhost' -addext 'subjectAltName=DNS:localhost' >"$fixture/tls.log" 2>&1
chmod 600 "$fixture/pg/server.key"
cat > "$fixture/pg/pg_hba.conf" <<'EOF'
local all all trust
hostssl mada_fixture mada_production_backup 127.0.0.1/32 scram-sha-256
EOF
pg_ctl -D "$fixture/pg" -l "$fixture/postgres.log" -o "-k $fixture/socket -p $port -h 127.0.0.1 -c ssl=on" -w start >/dev/null
trap 'pg_ctl -D "$fixture/pg" -m fast -w stop >/dev/null 2>&1 || true' EXIT
admin=(psql -X -w -h "$fixture/socket" -p "$port" -U qa_admin -v ON_ERROR_STOP=1)
pw=$(openssl rand -hex 32)
{
 printf 'CREATE ROLE mada_production_backup LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2 PASSWORD '\''%s'\'';\n' "$pw"
 printf 'ALTER ROLE mada_production_backup SET default_transaction_read_only=on;\nCREATE DATABASE mada_fixture;\nCREATE DATABASE mada_restore;\n'
} | "${admin[@]}" -d postgres >"$fixture/create.log" 2>&1
{
 printf 'GRANT CONNECT ON DATABASE mada_fixture TO mada_production_backup;\nGRANT USAGE ON SCHEMA public TO mada_production_backup;\n'
 while IFS= read -r t; do
  printf 'CREATE TABLE %s (id integer PRIMARY KEY, payload text NOT NULL);\nINSERT INTO %s VALUES (1, '\''one'\''),(2, '\''two'\'');\nALTER TABLE %s ENABLE ROW LEVEL SECURITY;\nGRANT SELECT ON %s TO mada_production_backup;\nCREATE POLICY mada_backup_read ON %s FOR SELECT TO mada_production_backup USING (true);\n' "$t" "$t" "$t" "$t" "$t"
 done < "$q/scripts/backup-tables-v1.txt"
 printf 'CREATE TABLE public.unrelated (id integer);\nINSERT INTO public.unrelated VALUES (123);\n'
} | "${admin[@]}" -d mada_fixture >"$fixture/schema.log" 2>&1
printf 'localhost:%s:mada_fixture:mada_production_backup:%s\n' "$port" "$pw" > "$fixture/pgpass"
unset pw
cat > "$fixture/service.conf" <<EOF
[mada_qa_tls]
host=localhost
hostaddr=127.0.0.1
port=$port
dbname=mada_fixture
user=mada_production_backup
sslmode=verify-full
sslrootcert=$fixture/pg/server.crt
connect_timeout=10
EOF
export GNUPGHOME="$fixture/gnupg"
mkdir -m 700 "$GNUPGHOME"
gpg --batch --pinentry-mode loopback --passphrase '' --quick-generate-key 'Mada synthetic backup fixture <fixture@example.invalid>' default default 1d >"$fixture/key.log" 2>&1
export MADA_BACKUP_GPG_RECIPIENT=$(gpg --batch --with-colons --list-keys | awk -F: '$1=="fpr" {print $10;exit}')

export PGSERVICEFILE="$fixture/service.conf" PGPASSFILE="$fixture/pgpass"
export MADA_BACKUP_MODE=production MADA_BACKUP_SERVICE=mada_qa_tls MADA_BACKUP_DATABASE=mada_fixture MADA_BACKUP_DIR="$fixture/backups" MADA_BACKUP_CONFIRM=YES
conn='service=mada_qa_tls sslmode=verify-full'
test "$(psql -X -w -At "$conn" -f "$q/scripts/backup-production-preflight.sql")" = BACKUP_ROLE_RLS_OK
echo ROLE_TLS_RLS_PREFLIGHT_PASS
if psql -X -w "$conn" -c 'select * from public.unrelated' >"$fixture/denied.log" 2>&1; then echo FAIL_UNRELATED_READ; exit 1; fi
if psql -X -w "$conn" -c 'insert into public.mada_public_users values (3, '\''blocked'\'')' >>"$fixture/denied.log" 2>&1; then echo FAIL_WRITE; exit 1; fi
echo LEAST_PRIVILEGE_PASS
bash "$q/scripts/backup-postgres.sh" | tee "$fixture/backup.log"
backup=$(find "$fixture/backups" -mindepth 1 -maxdepth 1 -type d -name 'mada-*' -print -quit)
test -n "$backup"
(cd "$backup"; sha256sum -c manifest.sha256)
gpg --batch --no-tty --pinentry-mode loopback --passphrase '' --decrypt "$backup/mada.dump.gpg" 2>"$fixture/decrypt.log" | pg_restore -h "$fixture/socket" -p "$port" -U qa_admin --exit-on-error --no-owner -d mada_restore >"$fixture/restore.log" 2>&1
while IFS= read -r t; do
 test "$("${admin[@]}" -d mada_restore -Atc "SELECT count(*) FROM $t")" = 2
done < "$q/scripts/backup-tables-v1.txt"
test "$("${admin[@]}" -d mada_restore -Atc "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relrowsecurity and left(c.relname,5)='mada_'")" = 14
test "$("${admin[@]}" -d mada_restore -Atc "select count(*) from pg_policy where polname='mada_backup_read'")" = 14
test "$("${admin[@]}" -d mada_restore -Atc "select to_regclass('public.unrelated') is null")" = t
echo ENCRYPTED_14_TABLE_RESTORE_RLS_PASS
"${admin[@]}" -d mada_fixture -c 'CREATE TABLE public.mada_unreviewed(id int)' >"$fixture/drift.log" 2>&1
if bash "$q/scripts/backup-postgres.sh" >"$fixture/rejection.log" 2>&1; then echo FAIL_INVENTORY_DRIFT; exit 1; fi
grep -q 'Backup inventory drift' "$fixture/rejection.log"
test "$(find "$fixture/backups" -mindepth 1 -maxdepth 1 -type d | wc -l)" = 1
echo INVENTORY_DRIFT_FAIL_CLOSED_PASS
"${admin[@]}" -d mada_fixture -c 'DROP TABLE public.mada_unreviewed; CREATE POLICY deny_fixture ON public.mada_public_users AS RESTRICTIVE FOR SELECT TO mada_production_backup USING (false);' >"$fixture/restrict.log" 2>&1
if bash "$q/scripts/backup-postgres.sh" >"$fixture/restriction-rejection.log" 2>&1; then echo FAIL_RESTRICTIVE_POLICY; exit 1; fi
grep -q 'Backup role or RLS visibility policy rejected' "$fixture/restriction-rejection.log"
echo RESTRICTIVE_POLICY_FAIL_CLOSED_PASS
printf 'BACKUP_PATCH_14_TABLE_TLS_RLS_ENCRYPT_RESTORE_PASS\n' > "$fixture/fixture.result"
cat "$fixture/fixture.result"
