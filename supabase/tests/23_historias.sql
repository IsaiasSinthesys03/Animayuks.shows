-- ═════════════════════════════════════════════════════════════════════════════
-- Batería 23: Historias (cuentos para dormir)
-- Corre dentro de una transacción que se DESHACE al final (rollback).
-- ═════════════════════════════════════════════════════════════════════════════

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-0000000023ad', 'historias.admin@prueba.invalid', '{"nombre":"Admin Historias"}'),
  ('a0000000-0000-4000-8000-0000000023c1', 'historias.cliente@prueba.invalid', '{"nombre":"Cliente Historias"}');
update public.perfiles set rol = 'admin' where id = 'a0000000-0000-4000-8000-0000000023ad';

-- Páginas de prueba: n páginas en la carpeta del cuento, con un sufijo para distinguir versiones
create function pg_temp.paginas(p_id uuid, n int, v text) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
    'numero', g,
    'imagen_url', public.url_r2_historias() || p_id || '/p/' || v || g || '.webp',
    'imagen_chica_url', public.url_r2_historias() || p_id || '/p/' || v || g || '-chica.webp',
    'ancho', 1200, 'alto', 1600, 'texto', 'Página ' || g) order by g)
  from generate_series(1, n) g
$$;
grant execute on function pg_temp.paginas(uuid, int, text) to authenticated, anon;

-- ── Admin con Google Authenticator ──────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000023ad', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000023ad","aal":"aal2"}', true);

do $$
declare
  a uuid; b uuid; s text;
begin
  insert into public.historias (id, titulo, personaje, edad, valor, minutos)
  values ('a0000000-0000-4000-8000-00000000230a', '  La Ñandú y el Búho ', 'lolita', '2-4', 'Amistad', 5) returning slug into s;
  if s <> 'la-nandu-y-el-buho' then raise exception 'PRUEBA FALLIDA HS01: slug inesperado %', s; end if;
  insert into public.historias (id, titulo) values ('a0000000-0000-4000-8000-00000000230b', 'La ñandú y el búho') returning slug into s;
  if s <> 'la-nandu-y-el-buho-2' then raise exception 'PRUEBA FALLIDA HS01: no desambiguó el slug (%)', s; end if;
  if (select estado from public.historias where id = 'a0000000-0000-4000-8000-00000000230a') <> 'procesando' then
    raise exception 'PRUEBA FALLIDA HS01: un cuento nuevo no empieza en procesando';
  end if;
  raise notice 'HS01 ok: el admin crea cuentos; la dirección web sale del título sin acentos y no se repite';
end $$;

do $$
declare malos int := 0;
begin
  begin insert into public.historias (titulo) values ('  '); exception when check_violation then malos := malos + 1; end;
  begin insert into public.historias (titulo, edad) values ('Cuento', '9-12'); exception when check_violation then malos := malos + 1; end;
  begin insert into public.historias (titulo, colores) values ('Cuento', '{"de":"rojo","a":"#000000","acento":"#ffffff"}'); exception when check_violation then malos := malos + 1; end;
  begin insert into public.historias (titulo, colores) values ('Cuento', '{"de":"#000000","a":"#000000"}'); exception when check_violation then malos := malos + 1; end;
  begin insert into public.historias (titulo, minutos) values ('Cuento', 0); exception when check_violation then malos := malos + 1; end;
  begin insert into public.historias (titulo, slug) values ('Cuento', 'Con Espacios!'); exception when check_violation then malos := malos + 1; end;
  begin insert into public.historias (titulo, portada_url) values ('Cuento', 'https://otro.sitio/x.webp'); exception when check_violation then malos := malos + 1; end;
  if malos <> 7 then raise exception 'PRUEBA FALLIDA HS02: aceptó % datos inválidos', 7 - malos; end if;
  raise notice 'HS02 ok: rechaza título vacío, edad, colores, minutos, dirección web y portada inválidos';
end $$;

do $$
declare
  hid constant uuid := 'a0000000-0000-4000-8000-00000000230a';
  viejas text[];
  h public.historias;
begin
  viejas := public.guardar_paginas_historia(hid, pg_temp.paginas(hid, 5, 'v1-'), public.url_r2_historias() || hid || '/portada-v1.webp');
  select * into h from public.historias where historias.id = hid;
  if h.num_paginas <> 5 or h.estado <> 'borrador' or h.proporcion <> 0.75 or cardinality(viejas) <> 0 then
    raise exception 'PRUEBA FALLIDA HS03: páginas=% estado=% proporción=% viejas=%', h.num_paginas, h.estado, h.proporcion, cardinality(viejas);
  end if;
  raise notice 'HS03 ok: guardar 5 páginas deja el cuento en borrador con su número de páginas y proporción';

  viejas := public.guardar_paginas_historia(hid, pg_temp.paginas(hid, 3, 'v2-'), public.url_r2_historias() || hid || '/portada-v1.webp');
  if (select count(*) from public.historia_paginas where historia_id = hid) <> 3
     or cardinality(viejas) <> 10
     or exists (select 1 from unnest(viejas) v where v like '%portada%') then
    raise exception 'PRUEBA FALLIDA HS04: reemplazo incorrecto, viejas=%', cardinality(viejas);
  end if;
  raise notice 'HS04 ok: reemplazar el PDF sustituye todas las páginas y devuelve los 10 archivos que ya no se usan';
end $$;

do $$
declare
  hid constant uuid := 'a0000000-0000-4000-8000-00000000230a';
  fallas int := 0;
  hueco jsonb;
begin
  hueco := pg_temp.paginas(hid, 4, 'x-') - 2;   -- quita la página 3
  begin perform public.guardar_paginas_historia(hid, hueco, public.url_r2_historias() || hid || '/portada.webp'); exception when others then fallas := fallas + 1; end;
  begin perform public.guardar_paginas_historia(hid, pg_temp.paginas('a0000000-0000-4000-8000-00000000230b', 2, 'x-'), public.url_r2_historias() || hid || '/portada.webp'); exception when others then fallas := fallas + 1; end;
  begin perform public.guardar_paginas_historia(hid, pg_temp.paginas(hid, 61, 'x-'), public.url_r2_historias() || hid || '/portada.webp'); exception when others then fallas := fallas + 1; end;
  begin perform public.guardar_paginas_historia(hid, pg_temp.paginas(hid, 2, 'x-'), 'https://media.animayuks.com/historias/' || hid || '/../otro.webp'); exception when others then fallas := fallas + 1; end;
  if fallas <> 4 then raise exception 'PRUEBA FALLIDA HS05: aceptó % páginas inválidas', 4 - fallas; end if;
  if (select count(*) from public.historia_paginas where historia_id = hid) <> 3 then
    raise exception 'PRUEBA FALLIDA HS05: un intento fallido cambió las páginas';
  end if;
  raise notice 'HS05 ok: rechaza huecos, archivos de otro cuento, más de 60 páginas y rutas tramposas, sin cambiar nada';
end $$;

do $$
declare fallo boolean := false;
begin
  begin perform public.publicar_historia('a0000000-0000-4000-8000-00000000230b'); exception when others then fallo := true; end;
  if not fallo then raise exception 'PRUEBA FALLIDA HS12: publicó un cuento sin páginas'; end if;
  perform public.publicar_historia('a0000000-0000-4000-8000-00000000230a');
  if (select estado from public.historias where id = 'a0000000-0000-4000-8000-00000000230a') <> 'publicada' then
    raise exception 'PRUEBA FALLIDA HS12: no publicó un cuento completo';
  end if;
  raise notice 'HS12 ok: solo se publica un cuento con páginas y portada';
end $$;

-- Tres cuentos más para probar visibilidad: borrador, oculto y programado a futuro
do $$
declare c uuid;
begin
  foreach c in array array['a0000000-0000-4000-8000-00000000230c', 'a0000000-0000-4000-8000-00000000230d', 'a0000000-0000-4000-8000-00000000230e']::uuid[] loop
    insert into public.historias (id, titulo) values (c, 'Cuento ' || right(c::text, 2));
    perform public.guardar_paginas_historia(c, pg_temp.paginas(c, 2, 'a-'), public.url_r2_historias() || c || '/portada.webp');
  end loop;
  perform public.publicar_historia('a0000000-0000-4000-8000-00000000230d');
  perform public.ocultar_historia('a0000000-0000-4000-8000-00000000230d');
  perform public.publicar_historia('a0000000-0000-4000-8000-00000000230e', now() + interval '3 days');
  perform public.ordenar_historias(array['a0000000-0000-4000-8000-00000000230e', 'a0000000-0000-4000-8000-00000000230a']::uuid[]);
  if (select orden from public.historias where id = 'a0000000-0000-4000-8000-00000000230e') <> 1
     or (select orden from public.historias where id = 'a0000000-0000-4000-8000-00000000230a') <> 2 then
    raise exception 'PRUEBA FALLIDA HS14: el orden del estante no quedó como se pidió';
  end if;
  raise notice 'HS14 ok: el admin reordena el estante';
end $$;
reset role;

-- ── Visitante ────────────────────────────────────────────────────────────────
set local role anon;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
do $$
declare n int; fallas int := 0;
begin
  select count(*) into n from public.historias where id::text like 'a0000000-0000-4000-8000-0000000023%';
  if n <> 1 then raise exception 'PRUEBA FALLIDA HS06: el visitante ve % cuentos (debía ver 1)', n; end if;
  select count(*) into n from public.historia_paginas where historia_id::text like 'a0000000-0000-4000-8000-0000000023%';
  if n <> 3 then raise exception 'PRUEBA FALLIDA HS06: el visitante ve % páginas (debía ver 3)', n; end if;
  raise notice 'HS06 ok: el visitante solo ve el cuento publicado y sus páginas; no borradores, ocultos ni programados';

  begin insert into public.historias (titulo) values ('Intruso'); exception when insufficient_privilege then fallas := fallas + 1; end;
  begin update public.historias set titulo = 'Cambiado' where id = 'a0000000-0000-4000-8000-00000000230a'; exception when insufficient_privilege then fallas := fallas + 1; end;
  begin delete from public.historia_paginas; exception when insufficient_privilege then fallas := fallas + 1; end;
  begin perform public.publicar_historia('a0000000-0000-4000-8000-00000000230c'); exception when insufficient_privilege then fallas := fallas + 1; end;
  begin perform public.guardar_paginas_historia('a0000000-0000-4000-8000-00000000230c', '[]', null); exception when insufficient_privilege then fallas := fallas + 1; end;
  begin perform 1 from public.historia_lecturas; exception when insufficient_privilege then fallas := fallas + 1; end;
  if fallas <> 6 then raise exception 'PRUEBA FALLIDA HS08: el visitante pudo hacer % cosas de admin', 6 - fallas; end if;
  raise notice 'HS08 ok: el visitante no crea, cambia ni borra cuentos, ni usa funciones del admin';
  raise notice 'HS11 ok: el visitante no puede leer las estadísticas';

  perform public.registrar_lectura('la-nandu-y-el-buho', 'abrir');
  perform public.registrar_lectura('la-nandu-y-el-buho', 'abrir');
  perform public.registrar_lectura('la-nandu-y-el-buho', 'terminar');
  perform public.registrar_lectura('la-nandu-y-el-buho', 'borrar-todo');
  perform public.registrar_lectura('cuento-0c', 'abrir');
end $$;
reset role;

do $$
declare l public.historia_lecturas;
begin
  select * into l from public.historia_lecturas where historia_id = 'a0000000-0000-4000-8000-00000000230a';
  if l.aperturas <> 2 or l.terminadas <> 1 then raise exception 'PRUEBA FALLIDA HS10: aperturas=% terminadas=%', l.aperturas, l.terminadas; end if;
  if exists (select 1 from public.historia_lecturas where historia_id = 'a0000000-0000-4000-8000-00000000230c') then
    raise exception 'PRUEBA FALLIDA HS10: contó la lectura de un borrador';
  end if;
  raise notice 'HS10 ok: las lecturas se cuentan por día, solo de cuentos visibles y solo eventos válidos';
end $$;

-- Programado: cuando llega su fecha se vuelve visible
update public.historias set publicar_en = now() - interval '1 minute' where id = 'a0000000-0000-4000-8000-00000000230e';
set local role anon;
do $$ begin
  if not exists (select 1 from public.historias where id = 'a0000000-0000-4000-8000-00000000230e') then
    raise exception 'PRUEBA FALLIDA HS07: un cuento programado no apareció al llegar su fecha';
  end if;
  raise notice 'HS07 ok: un cuento programado aparece solo cuando llega su fecha';
end $$;
reset role;

-- ── Cliente con sesión y admin sin Google Authenticator ─────────────────────
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000023ad', true),
       set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000023ad","aal":"aal1"}', true);
do $$
declare fallas int := 0; n int;
begin
  begin insert into public.historias (titulo) values ('Sin código'); exception when insufficient_privilege then fallas := fallas + 1; end;
  begin perform public.publicar_historia('a0000000-0000-4000-8000-00000000230c'); exception when raise_exception then fallas := fallas + 1; end;
  select count(*) into n from public.historias where id = 'a0000000-0000-4000-8000-00000000230c';
  if n = 0 then fallas := fallas + 1; end if;
  if fallas <> 3 then raise exception 'PRUEBA FALLIDA HS09: un admin sin Google Authenticator pudo administrar cuentos'; end if;
  raise notice 'HS09 ok: un admin sin el código de Google Authenticator no crea, publica ni ve borradores';
end $$;
reset role;

-- ── Borrar un cuento borra sus páginas y estadísticas ───────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000023ad","aal":"aal2"}', true);
do $$ begin
  delete from public.historias where id = 'a0000000-0000-4000-8000-00000000230a';
  if exists (select 1 from public.historia_paginas where historia_id = 'a0000000-0000-4000-8000-00000000230a')
     or exists (select 1 from public.historia_lecturas where historia_id = 'a0000000-0000-4000-8000-00000000230a') then
    raise exception 'PRUEBA FALLIDA HS13: quedaron páginas o lecturas de un cuento borrado';
  end if;
  raise notice 'HS13 ok: borrar un cuento borra sus páginas y sus estadísticas';
end $$;
reset role;

rollback;
