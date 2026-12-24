-- ═════════════════════════════════════════════════════════════════════════════
-- Batería 25: almacenamiento, limpieza del historial y configuración privada
-- Corre dentro de una transacción que se DESHACE al final (rollback).
-- ═════════════════════════════════════════════════════════════════════════════

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-0000000025ad', 'espacio.admin@prueba.invalid', '{"nombre":"Admin Espacio"}'),
  ('a0000000-0000-4000-8000-0000000025c1', 'espacio.cliente@prueba.invalid', '{"nombre":"Cliente Espacio"}');
update public.perfiles set rol = 'admin' where id = 'a0000000-0000-4000-8000-0000000025ad';

-- Limpieza: borra lo de hace 8 días y conserva lo de hace 6
do $$
begin
  insert into cron.job_run_details (jobid, runid, status, start_time, end_time) values
    (999901, 999999999001, 'succeeded', now() - interval '8 days', now() - interval '8 days'),
    (999901, 999999999002, 'succeeded', now() - interval '6 days', now() - interval '6 days');
  if public.limpiar_historial_tareas() < 1 then raise exception 'PRUEBA FALLIDA AL07: no borró nada'; end if;
  if (select array_agg(runid) from cron.job_run_details where jobid = 999901) <> array[999999999002]::bigint[] then raise exception 'PRUEBA FALLIDA AL07'; end if;
  raise notice 'AL07 ok: conserva solo los últimos 7 días del historial';
  if (select count(*) from cron.job where jobname = 'ay-limpiar-historial' and active) <> 1
     or (select count(*) from cron.job where jobname like 'ay-%' and active) <> 7 then raise exception 'PRUEBA FALLIDA AL08'; end if;
  raise notice 'AL08 ok: la limpieza quedó programada y las otras 6 tareas siguen';
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000025ad', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000025ad","aal":"aal2"}', true);

do $$
declare r jsonb; malos int := 0;
begin
  r := public.medir_almacenamiento();
  if (r #>> '{base,bytes}')::bigint < 1000000 or (r #>> '{base,historial_tareas}')::bigint < 1 or jsonb_array_length(r #> '{archivos,buckets}') < 4
     or (r #>> '{limites,r2_mb}')::int < 100 then raise exception 'PRUEBA FALLIDA AL01: %', r; end if;
  raise notice 'AL01 ok: el admin ve base, archivos y límites';
  if (r #>> '{archivos,bytes}')::numeric <> (select sum((b ->> 'bytes')::numeric) from jsonb_array_elements(r #> '{archivos,buckets}') b) then raise exception 'PRUEBA FALLIDA AL06'; end if;
  raise notice 'AL06 ok: los buckets suman el total';

  update public.limites_almacenamiento set r2_mb = 20480 where id = 1;
  if (public.medir_almacenamiento() #>> '{limites,r2_mb}')::int <> 20480 then raise exception 'PRUEBA FALLIDA AL05: no guardó'; end if;
  begin update public.limites_almacenamiento set r2_mb = 0; exception when check_violation then malos := malos + 1; end;
  begin update public.limites_almacenamiento set supabase_bd_mb = -5; exception when check_violation then malos := malos + 1; end;
  begin insert into public.limites_almacenamiento (id) values (2); exception when insufficient_privilege or check_violation then malos := malos + 1; end;
  begin perform public.limpiar_historial_tareas(); exception when insufficient_privilege then malos := malos + 1; end;
  if malos <> 4 then raise exception 'PRUEBA FALLIDA AL05: % de 4', malos; end if;
  raise notice 'AL05 ok: el admin cambia los límites; los inválidos se rechazan';

  update public.configuracion set correo_avisos = 'avisos@prueba.invalid', banco = 'BBVA', titular_cuenta = 'Dueño', clabe = '012180001234567891' where id = 1;
  if (public.configuracion_admin()).correo_avisos <> 'avisos@prueba.invalid' or (public.configuracion_admin()).clabe <> '012180001234567891' then raise exception 'PRUEBA FALLIDA AL09'; end if;
  raise notice 'AL09 ok: el admin lee y guarda el correo de avisos y los datos bancarios';
end $$;

create function pg_temp.negado(p_sql text) returns boolean language plpgsql as $$
begin execute p_sql; return false;
exception when insufficient_privilege then return true; when raise_exception then return sqlerrm = 'NO_AUTORIZADO'; end $$;
grant execute on function pg_temp.negado(text) to anon, authenticated;

-- Solo contraseña (aal1)
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000025ad', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000025ad","aal":"aal1"}', true);

do $$ begin
  if not pg_temp.negado('select public.medir_almacenamiento()') or not pg_temp.negado('select public.configuracion_admin()') then raise exception 'PRUEBA FALLIDA AL02'; end if;
  raise notice 'AL02 ok: sin Google Authenticator no se mide ni se lee la configuración completa';
end $$;

-- Cliente
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000025c1', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000025c1","aal":"aal1"}', true);

do $$
declare n int;
begin
  if not pg_temp.negado('select public.medir_almacenamiento()') or not pg_temp.negado('select public.configuracion_admin()') then raise exception 'PRUEBA FALLIDA AL03'; end if;
  update public.limites_almacenamiento set r2_mb = 500 where true;
  get diagnostics n = row_count;
  if n <> 0 or exists (select 1 from public.limites_almacenamiento) then raise exception 'PRUEBA FALLIDA AL03: ve o cambia los límites'; end if;
  raise notice 'AL03 ok: un cliente no mide ni ve los límites';
end $$;

-- Cliente y público: datos privados cerrados, datos públicos abiertos
do $$
declare c text; r text;
begin
  foreach r in array array['authenticated', 'anon'] loop
    execute format('set local role %I', r);
    foreach c in array array['correo_avisos', 'remitente_correo', 'banco', 'titular_cuenta', 'clabe', '*'] loop
      if not pg_temp.negado('select ' || c || ' from public.configuracion') then raise exception 'PRUEBA FALLIDA AL10: % lee %', r, c; end if;
    end loop;
    if (select nombre_negocio from public.configuracion where id = 1) is null then raise exception 'PRUEBA FALLIDA AL10: % no lee lo público', r; end if;
  end loop;
  raise notice 'AL10 ok: correo de avisos y datos bancarios cerrados; lo público sigue abierto';
  if not pg_temp.negado('select public.medir_almacenamiento()') or not pg_temp.negado('select public.limpiar_historial_tareas()')
     or not pg_temp.negado('select public.configuracion_admin()') or not pg_temp.negado('select 1 from public.limites_almacenamiento') then raise exception 'PRUEBA FALLIDA AL04'; end if;
  raise notice 'AL04 ok: el público no puede llamar nada de esto';
end $$;

rollback;
