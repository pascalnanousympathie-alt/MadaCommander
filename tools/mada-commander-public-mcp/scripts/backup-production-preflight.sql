-- Read-only role and RLS gate. The caller independently checks the exact inventory.
WITH target AS (
  SELECT c.oid, c.relowner, c.relrowsecurity
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('r','p')
    AND left(c.relname,5)='mada_'
), role_check AS (
  SELECT oid FROM pg_catalog.pg_roles
  WHERE rolname=current_user AND rolname='mada_production_backup'
    AND rolcanlogin AND NOT rolinherit AND NOT rolsuper
    AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication
    AND NOT rolbypassrls
)
SELECT CASE WHEN current_user=session_user
  AND current_setting('transaction_read_only')='on'
  AND (SELECT count(*) FROM role_check)=1
  AND (SELECT count(*) FROM target)=14
  AND NOT EXISTS (
    SELECT 1 FROM target t
    CROSS JOIN role_check r
    WHERE NOT t.relrowsecurity
       OR t.relowner=r.oid
       OR NOT has_table_privilege(current_user,t.oid,'SELECT')
       OR has_table_privilege(current_user,t.oid,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
       OR has_any_column_privilege(current_user,t.oid,'INSERT,UPDATE,REFERENCES')
       OR NOT EXISTS (
         SELECT 1 FROM pg_catalog.pg_policy p
         WHERE p.polrelid=t.oid AND p.polpermissive AND p.polcmd='r'
           AND p.polname='mada_backup_read' AND r.oid=ANY(p.polroles)
           AND pg_get_expr(p.polqual,p.polrelid)='true'
       )
       OR EXISTS (
         SELECT 1 FROM pg_catalog.pg_policy p
         WHERE p.polrelid=t.oid AND NOT p.polpermissive AND p.polcmd IN ('r','*')
           AND EXISTS (SELECT 1 FROM unnest(p.polroles) AS pr(oid)
                        WHERE CASE WHEN pr.oid=0 THEN true
                              ELSE pg_has_role(current_user,pr.oid,'USAGE') END)
       )
  ) THEN 'BACKUP_ROLE_RLS_OK' ELSE 'BACKUP_ROLE_RLS_REJECTED' END;
