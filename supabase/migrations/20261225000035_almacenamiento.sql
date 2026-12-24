-- ═════════════════════════════════════════════════════════════════════════════
-- Migración 35: espacio usado en Supabase y limpieza del historial de tareas
-- El panel muestra barras de almacenamiento. El historial de pg_cron crece unos
-- 3,400 registros al día: se conservan los últimos 7 días.
-- ═════════════════════════════════════════════════════════════════════════════

begin;

-- ── Límites del plan contratado (solo admin) ─────────────────────────────────
create table public.limites_almacenamiento (
  id smallint primary key default 1 check (id = 1),              -- una sola fila
  supabase_bd_mb int not null default 500 check (supabase_bd_mb between 100 and 10485760),
  supabase_archivos_mb int not null default 1024 check (supabase_archivos_mb between 100 and 10485760),
  r2_mb int not null default 10240 check (r2_mb between 100 and 10485760),
  actualizado_en timestamptz not null default now()
);
insert into public.limites_almacenamiento default values;

alter table public.limites_almacenamiento enable row level security;
revoke all on public.limites_almacenamiento from public, anon, authenticated;
grant select on public.limites_almacenamiento to authenticated;
grant update (supabase_bd_mb, supabase_archivos_mb, r2_mb, actualizado_en)
  on public.limites_almacenamiento to authenticated;
create policy "limites: admin lee" on public.limites_almacenamiento
  for select to authenticated using (public.es_admin());
create policy "limites: admin actualiza" on public.limites_almacenamiento
  for update to authenticated using (public.es_admin()) with check (public.es_admin());

-- ── Medición ─────────────────────────────────────────────────────────────────
create function public.medir_almacenamiento()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  return jsonb_build_object(
    'medido_en', now(),
    'base', jsonb_build_object(
      'bytes', (select sum(pg_catalog.pg_database_size(d.oid)) from pg_catalog.pg_database d),
      'historial_tareas', pg_catalog.pg_total_relation_size('cron.job_run_details'::regclass)),
    'archivos', (
      select jsonb_build_object(
        'bytes', coalesce(sum(t.bytes), 0),
        'buckets', coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'bytes', t.bytes, 'archivos', t.n) order by t.bytes desc), '[]'))
      from (
        select b.id, count(o.id) as n, coalesce(sum((o.metadata ->> 'size')::bigint), 0) as bytes
        from storage.buckets b left join storage.objects o on o.bucket_id = b.id
        group by b.id) t),
    'limites', (select to_jsonb(l) - 'id' from public.limites_almacenamiento l));
end $$;

revoke all on function public.medir_almacenamiento() from public, anon, authenticated;
grant execute on function public.medir_almacenamiento() to authenticated;

-- ── Limpieza diaria (9:20 UTC, 3:20 en Mérida) ───────────────────────────────
create function public.limpiar_historial_tareas()
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.limpiar_historial_tareas() from public, anon, authenticated;

select cron.schedule('ay-limpiar-historial', '20 9 * * *', 'select public.limpiar_historial_tareas()');

commit;

-- Para deshacer:
--   select cron.unschedule('ay-limpiar-historial');
--   drop function public.limpiar_historial_tareas(); drop function public.medir_almacenamiento();
--   drop table public.limites_almacenamiento;
