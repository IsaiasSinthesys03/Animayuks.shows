-- ═════════════════════════════════════════════════════════════════════════════
-- Batería 22: el panel exige Google Authenticator (aal2)
-- Corre dentro de una transacción que se DESHACE al final (rollback).
-- ═════════════════════════════════════════════════════════════════════════════

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-0000000022ad', 'dospasos.admin@prueba.invalid', '{"nombre":"Admin Dos Pasos"}'),
  ('a0000000-0000-4000-8000-0000000022c1', 'dospasos.cliente@prueba.invalid', '{"nombre":"Cliente Dos Pasos"}');
update public.perfiles set rol = 'admin' where id = 'a0000000-0000-4000-8000-0000000022ad';

-- ── Admin con solo contraseña (aal1) ────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000022ad', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000022ad","aal":"aal1"}', true);
do $$
declare n int;
begin
  if public.es_admin() then raise exception 'PRUEBA FALLIDA D01: con solo contraseña cuenta como admin'; end if;
  update public.configuracion set nombre_negocio = nombre_negocio where id = 1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'PRUEBA FALLIDA D02: con solo contraseña pudo cambiar la configuración'; end if;
  select count(*) into n from public.clientes where usuario_id <> auth.uid();
  if n <> 0 then raise exception 'PRUEBA FALLIDA D03: con solo contraseña ve clientes ajenos'; end if;
  raise notice 'D01 ok: sin el código de Google Authenticator la cuenta admin no es admin';
  raise notice 'D02 ok: sin el código no puede cambiar la configuración';
  raise notice 'D03 ok: sin el código no ve los datos de los clientes';
end $$;
reset role;

-- ── Admin sin el dato "aal" en el token ─────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000022ad"}', true);
do $$ begin
  if public.es_admin() then raise exception 'PRUEBA FALLIDA D04: un token sin nivel cuenta como admin'; end if;
  raise notice 'D04 ok: un token sin nivel de verificación no da permisos de admin';
end $$;
reset role;

-- ── Admin con el código (aal2) ──────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000022ad","aal":"aal2"}', true);
do $$
declare n int;
begin
  if not public.es_admin() then raise exception 'PRUEBA FALLIDA D05: con el código no cuenta como admin'; end if;
  update public.configuracion set nombre_negocio = nombre_negocio where id = 1;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'PRUEBA FALLIDA D05: con el código no pudo cambiar la configuración'; end if;
  raise notice 'D05 ok: con el código de Google Authenticator el admin trabaja normal';
end $$;
reset role;

-- ── Un cliente con aal2 sigue sin ser admin ─────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000022c1', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000022c1","aal":"aal2"}', true);
do $$ begin
  if public.es_admin() then raise exception 'PRUEBA FALLIDA D06: un cliente con aal2 cuenta como admin'; end if;
  raise notice 'D06 ok: el código no convierte a un cliente en admin';
end $$;
reset role;

-- ── El público sigue leyendo lo de siempre ──────────────────────────────────
set local role anon;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
do $$
declare n int;
begin
  select count(*) into n from public.configuracion;
  if n <> 1 then raise exception 'PRUEBA FALLIDA D07: el público ya no lee la configuración'; end if;
  perform * from public.shows limit 1;
  raise notice 'D07 ok: el sitio público sigue leyendo configuración y shows';
end $$;
reset role;

do $$ begin raise notice 'Batería 22 completa: 7 pruebas ok. Deshaciendo los datos de prueba...'; end $$;
rollback;
