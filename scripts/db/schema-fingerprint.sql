-- One hash per kind of object in the public schema, plus the storage buckets. Read-only.
-- Two databases with the same hashes have the same structure and permissions.
with items as (
  select 'column' as kind,
    table_name || '.' || column_name || ' ' || udt_name || ' null=' || is_nullable
      || ' default=' || coalesce(column_default, '-') as item
  from information_schema.columns where table_schema = 'public'
  union all
  select 'constraint', conrelid::regclass::text || ' ' || conname || ' ' || pg_get_constraintdef(oid)
  from pg_constraint where connamespace = 'public'::regnamespace and contype <> 'n'
  union all
  select 'index', indexdef from pg_indexes where schemaname = 'public'
  union all
  select 'policy', concat_ws(' ', schemaname, tablename, policyname, cmd, array_to_string(roles, ','),
    md5(regexp_replace(coalesce(qual, '-') || coalesce(with_check, '-'), '\s+', '', 'g')))
  from pg_policies where schemaname in ('public', 'storage')
  union all
  select 'function', p.oid::regprocedure::text || ' definer=' || p.prosecdef || ' '
    || md5(regexp_replace(p.prosrc, '\s+', '', 'g'))
  from pg_proc p where pronamespace = 'public'::regnamespace
  union all
  select 'fnconfig', p.oid::regprocedure::text || ' ' || coalesce(array_to_string(proconfig, ','), '-')
  from pg_proc p where pronamespace = 'public'::regnamespace
  union all
  select 'fnacl', p.oid::regprocedure::text || ' ' || r || ' ' || has_function_privilege(r, p.oid, 'execute')
  from pg_proc p, unnest(array['anon', 'authenticated', 'service_role']) r
  where pronamespace = 'public'::regnamespace
  union all
  select 'trigger', pg_get_triggerdef(t.oid)
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  where not tgisinternal and c.relnamespace = 'public'::regnamespace
  union all
  select 'tableacl', c.relname || ' ' || r || ' ' || p || ' ' || has_table_privilege(r, c.oid, p)
  from pg_class c, unnest(array['anon', 'authenticated']) r,
    unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  union all
  select 'serviceacl', c.relname || ' ' || p || ' ' || has_table_privilege('service_role', c.oid, p)
  from pg_class c, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  union all
  select 'bucket', concat_ws(' ', id, name, public, coalesce(file_size_limit::text, '-'),
    coalesce(array_to_string(allowed_mime_types, ','), '-'))
  from storage.buckets
  union all
  select 'rls', relname || ' ' || relrowsecurity
  from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
)
select kind, count(*)::int as objects, md5(string_agg(item, E'\n' order by item collate "C")) as hash
from items group by kind order by kind;
