-- ═════════════════════════════════════════════════════════════════════════════
-- Batería 24: cuentos animados (paquete .zip)
-- Corre dentro de una transacción que se DESHACE al final (rollback).
-- ═════════════════════════════════════════════════════════════════════════════

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-0000000024ad', 'animadas.admin@prueba.invalid', '{"nombre":"Admin Animadas"}');
update public.perfiles set rol = 'admin' where id = 'a0000000-0000-4000-8000-0000000024ad';

create function pg_temp.escenas(n int) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('texto', ' Escena ' || g || ' ', 'extra', 'no se guarda') order by g) from generate_series(1, n) g
$$;
create function pg_temp.base(p uuid) returns text language sql as $$ select public.url_r2_historias() || p || '/' $$;
grant execute on function pg_temp.escenas(int), pg_temp.base(uuid) to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000024ad', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000024ad","aal":"aal2"}', true);

do $$
declare
  h constant uuid := 'a0000000-0000-4000-8000-00000000240a';
  pdf constant uuid := 'a0000000-0000-4000-8000-00000000240b';
  paquete text := pg_temp.base(h) || 'v/a0000000-0000-4000-8000-000000002401/index.html';
  portada text := pg_temp.base(h) || 'v/a0000000-0000-4000-8000-000000002401/portada.webp';
  f public.historias;
  malos int := 0;
begin
  insert into public.historias (id, titulo, tipo) values (h, 'Cuento animado de prueba', 'animada');
  insert into public.historias (id, titulo) values (pdf, 'Cuento PDF de prueba');
  if (select tipo from public.historias where id = pdf) <> 'pdf' then raise exception 'PRUEBA FALLIDA HA01'; end if;
  begin perform public.publicar_historia(h); exception when others then
    if sqlerrm <> 'HISTORIA_INCOMPLETA' then raise; end if; malos := 1; end;
  if malos <> 1 then raise exception 'PRUEBA FALLIDA HA01: publicó un cuento animado sin paquete'; end if;
  raise notice 'HA01 ok: un cuento sin tipo es PDF y uno animado no se publica sin paquete';

  malos := 0;
  begin perform public.guardar_paquete_historia(h, 'https://otro.sitio/v/a0000000-0000-4000-8000-000000002401/index.html', portada, pg_temp.escenas(3)); exception when check_violation then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(h, pg_temp.base(pdf) || 'v/a0000000-0000-4000-8000-000000002401/index.html', portada, pg_temp.escenas(3)); exception when check_violation then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(h, pg_temp.base(h) || 'v/x/index.html', portada, pg_temp.escenas(3)); exception when check_violation then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(h, null, portada, pg_temp.escenas(3)); exception when raise_exception then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(h, paquete, 'https://otro.sitio/x.webp', pg_temp.escenas(3)); exception when raise_exception then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(h, paquete, portada, pg_temp.escenas(2)); exception when raise_exception then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(h, paquete, portada, pg_temp.escenas(81)); exception when raise_exception then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(h, paquete, portada, '[{"texto":"a"},{"texto":" "},{}]'); exception when raise_exception then malos := malos + 1; end;
  begin perform public.guardar_paquete_historia(pdf, paquete, portada, pg_temp.escenas(3)); exception when raise_exception then malos := malos + 1; end;
  if malos <> 9 then raise exception 'PRUEBA FALLIDA HA02: aceptó % paquetes inválidos', 9 - malos; end if;
  raise notice 'HA02 ok: rechaza paquetes de otro sitio, de otro cuento, incompletos o en un cuento PDF';

  perform public.guardar_paquete_historia(h, paquete, portada, pg_temp.escenas(80));
  if (select num_paginas from public.historias where id = h) <> 80 then raise exception 'PRUEBA FALLIDA HA03: no aceptó 80 escenas'; end if;
  perform public.guardar_paquete_historia(h, paquete, portada, pg_temp.escenas(4));
  select * into f from public.historias where id = h;
  if f.estado <> 'borrador' or f.num_paginas <> 4 or f.paquete_url <> paquete or f.escenas -> 0 <> '{"texto":"Escena 1"}' or f.escenas -> 3 ->> 'texto' <> 'Escena 4' then
    raise exception 'PRUEBA FALLIDA HA03: %', row_to_json(f);
  end if;
  raise notice 'HA03 ok: guarda el paquete en borrador con el texto de sus escenas en orden';
end $$;

-- Solo contraseña (aal1): sin permisos
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000024ad","aal":"aal1"}', true);
do $$
declare ok boolean := false;
begin
  begin perform public.guardar_paquete_historia('a0000000-0000-4000-8000-00000000240a', 'x', 'x', '[]');
  exception when raise_exception then ok := sqlerrm = 'NO_AUTORIZADO'; end;
  if not ok then raise exception 'PRUEBA FALLIDA HA04'; end if;
  raise notice 'HA04 ok: sin Google Authenticator no se puede guardar un paquete';
end $$;

-- Público
set local role anon;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
declare ok boolean := false;
begin
  if exists (select 1 from public.historias where id = 'a0000000-0000-4000-8000-00000000240a') then raise exception 'PRUEBA FALLIDA HA05: ve un borrador'; end if;
  begin perform public.guardar_paquete_historia('a0000000-0000-4000-8000-00000000240a', 'x', 'x', '[]');
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'PRUEBA FALLIDA HA05: el público puede llamar la función'; end if;
  raise notice 'HA05 ok: el público no ve borradores animados ni puede guardar paquetes';
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000024ad', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000024ad","aal":"aal2"}', true);
select public.publicar_historia('a0000000-0000-4000-8000-00000000240a');
set local role anon;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  if (select tipo from public.historias where id = 'a0000000-0000-4000-8000-00000000240a') is distinct from 'animada' then raise exception 'PRUEBA FALLIDA HA06'; end if;
  raise notice 'HA06 ok: publicado, el público lo ve como animado';
end $$;

rollback;
