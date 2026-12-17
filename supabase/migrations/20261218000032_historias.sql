-- ═════════════════════════════════════════════════════════════════════════════
-- Migración 32: Historias ("Cuentos para dormir")
-- El admin sube un PDF desde el panel; cada página se guarda como imagen WebP en
-- Cloudflare R2 (media.animayuks.com/historias/{id}/...). Aquí viven los datos
-- del cuento, sus páginas y un conteo anónimo de lecturas.
-- El público solo ve cuentos publicados; el admin (es_admin, con Google
-- Authenticator) ve y cambia todo.
-- ═════════════════════════════════════════════════════════════════════════════

begin;

-- Dirección pública donde deben estar los archivos de cada cuento
create or replace function public.url_r2_historias()
returns text language sql immutable set search_path = '' as $$
  select 'https://media.animayuks.com/historias/'
$$;

-- ¿La URL pertenece a la carpeta de ese cuento en R2?
create or replace function public.url_de_historia(p_url text, p_historia uuid)
returns boolean language sql immutable set search_path = '' as $$
  select p_url is not null
     and left(p_url, length(public.url_r2_historias() || p_historia::text || '/')) = public.url_r2_historias() || p_historia::text || '/'
     and p_url !~ '\.\.'
     and p_url ~ '^[A-Za-z0-9:/._-]+$'
$$;

-- ── Tablas ───────────────────────────────────────────────────────────────────
create table public.historias (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 80),
  titulo         text not null check (length(btrim(titulo)) between 3 and 90),
  resumen        text not null default '' check (length(resumen) <= 240),
  personaje      text check (personaje in ('fango', 'lolita', 'mila', 'otro')),
  edad           text not null default '4-6' check (edad in ('2-4', '4-6', '6-8')),
  valor          text not null default 'Imaginación' check (length(btrim(valor)) between 2 and 30),
  minutos        smallint not null default 5 check (minutos between 1 and 60),
  colores        jsonb not null default '{"de":"#312e81","a":"#8b5cf6","acento":"#ddd6fe"}'
                 check (
                   jsonb_typeof(colores) = 'object'
                   and colores ?& array['de', 'a', 'acento']
                   and (colores - array['de', 'a', 'acento']) = '{}'::jsonb
                   and colores ->> 'de' ~ '^#[0-9a-fA-F]{6}$'
                   and colores ->> 'a' ~ '^#[0-9a-fA-F]{6}$'
                   and colores ->> 'acento' ~ '^#[0-9a-fA-F]{6}$'
                 ),
  portada_url    text,
  estado         text not null default 'procesando' check (estado in ('procesando', 'borrador', 'publicada', 'oculta')),
  publicar_en    timestamptz,
  nuevo_hasta    date,
  destacado      boolean not null default false,
  orden          integer not null default 0,
  num_paginas    smallint not null default 0 check (num_paginas between 0 and 60),
  proporcion     numeric(5,4) check (proporcion is null or proporcion between 0.3 and 2),
  creado_por     uuid references auth.users (id) on delete set null default auth.uid(),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint historias_portada_propia check (portada_url is null or public.url_de_historia(portada_url, id)),
  constraint historias_publicada_completa check (estado <> 'publicada' or (num_paginas > 0 and portada_url is not null))
);
comment on table public.historias is 'Cuentos para dormir. Las imágenes de las páginas viven en Cloudflare R2.';
create index historias_visibles on public.historias (estado, publicar_en);
create index historias_orden on public.historias (orden, creado_en);

create table public.historia_paginas (
  historia_id      uuid not null references public.historias (id) on delete cascade,
  numero           smallint not null check (numero between 1 and 60),
  imagen_url       text not null,
  imagen_chica_url text not null,
  ancho            smallint not null check (ancho > 0),
  alto             smallint not null check (alto > 0),
  texto            text check (length(texto) <= 2000),
  audio_url        text,
  audio_segundos   numeric(6,2) check (audio_segundos is null or audio_segundos > 0),
  primary key (historia_id, numero),
  check (public.url_de_historia(imagen_url, historia_id)),
  check (public.url_de_historia(imagen_chica_url, historia_id)),
  check (audio_url is null or public.url_de_historia(audio_url, historia_id))
);

create table public.historia_lecturas (
  historia_id uuid not null references public.historias (id) on delete cascade,
  dia         date not null,
  aperturas   integer not null default 0,
  terminadas  integer not null default 0,
  primary key (historia_id, dia)
);

create trigger historias_actualizado before update on public.historias
  for each row execute function public.tocar_actualizado();

-- ── Dirección web (slug) automática ─────────────────────────────────────────
create or replace function public.slug_de_texto(p_texto text)
returns text language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(regexp_replace(lower(translate(coalesce(p_texto, ''),
    'ÁÉÍÓÚÜÑáéíóúüñÀÈÌÒÙàèìòù', 'AEIOUUNaeiouunAEIOUaeiou')), '[^a-z0-9]+', '-', 'g'), '-{2,}', '-', 'g'), '-'), 70)
$$;

create or replace function public.historias_slug()
returns trigger language plpgsql set search_path = '' as $$
declare
  base text;
  candidato text;
  n int := 1;
begin
  new.titulo := btrim(new.titulo);
  if new.slug is null or btrim(new.slug) = '' then
    base := public.slug_de_texto(new.titulo);
    if length(base) < 3 then base := 'cuento'; end if;
    candidato := base;
    while exists (select 1 from public.historias h where h.slug = candidato and h.id <> new.id) loop
      n := n + 1;
      candidato := base || '-' || n;
    end loop;
    new.slug := candidato;
  else
    new.slug := lower(btrim(new.slug));
  end if;
  return new;
end $$;

create trigger historias_slug before insert or update of slug, titulo on public.historias
  for each row execute function public.historias_slug();

-- ── Visibilidad pública ─────────────────────────────────────────────────────
create or replace function public.historia_visible(p_estado text, p_publicar_en timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select p_estado = 'publicada' and (p_publicar_en is null or p_publicar_en <= now())
$$;

alter table public.historias enable row level security;
alter table public.historia_paginas enable row level security;
alter table public.historia_lecturas enable row level security;

create policy historias_leer on public.historias for select to anon, authenticated
  using (public.historia_visible(estado, publicar_en) or public.es_admin());
create policy historias_admin_insertar on public.historias for insert to authenticated with check (public.es_admin());
create policy historias_admin_cambiar on public.historias for update to authenticated using (public.es_admin()) with check (public.es_admin());
create policy historias_admin_borrar on public.historias for delete to authenticated using (public.es_admin());

create policy historia_paginas_leer on public.historia_paginas for select to anon, authenticated
  using (public.es_admin() or exists (
    select 1 from public.historias h where h.id = historia_id and public.historia_visible(h.estado, h.publicar_en)));
create policy historia_paginas_admin on public.historia_paginas for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

create policy historia_lecturas_admin on public.historia_lecturas for select to authenticated using (public.es_admin());

revoke all on public.historias, public.historia_paginas, public.historia_lecturas from anon, authenticated;
grant select on public.historias, public.historia_paginas to anon, authenticated;
grant insert, update, delete on public.historias, public.historia_paginas to authenticated;
grant select on public.historia_lecturas to authenticated;

-- ── Funciones del admin ─────────────────────────────────────────────────────

-- Reemplaza todas las páginas de un cuento (todo o nada) y devuelve las URLs
-- que dejaron de usarse, para borrarlas de R2.
create or replace function public.guardar_paginas_historia(p_historia uuid, p_paginas jsonb, p_portada text)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  viejas text[];
  nuevas text[];
  n int;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if not exists (select 1 from public.historias where id = p_historia) then raise exception 'HISTORIA_NO_EXISTE'; end if;
  if jsonb_typeof(p_paginas) <> 'array' then raise exception 'PAGINAS_INVALIDAS'; end if;
  n := jsonb_array_length(p_paginas);
  if n < 1 or n > 60 then raise exception 'PAGINAS_FUERA_DE_RANGO'; end if;
  if (select array_agg((e ->> 'numero')::int order by (e ->> 'numero')::int) from jsonb_array_elements(p_paginas) e)
     <> (select array_agg(g) from generate_series(1, n) g) then
    raise exception 'PAGINAS_NO_CONSECUTIVAS';
  end if;
  if p_portada is null or not public.url_de_historia(p_portada, p_historia) then raise exception 'PORTADA_INVALIDA'; end if;

  select array_agg(u) into viejas from (
    select imagen_url u from public.historia_paginas where historia_id = p_historia
    union select imagen_chica_url from public.historia_paginas where historia_id = p_historia
    union select audio_url from public.historia_paginas where historia_id = p_historia and audio_url is not null
    union select portada_url from public.historias where id = p_historia and portada_url is not null
  ) x;

  delete from public.historia_paginas where historia_id = p_historia;
  insert into public.historia_paginas (historia_id, numero, imagen_url, imagen_chica_url, ancho, alto, texto, audio_url, audio_segundos)
  select p_historia, (e ->> 'numero')::smallint, e ->> 'imagen_url', e ->> 'imagen_chica_url',
         (e ->> 'ancho')::smallint, (e ->> 'alto')::smallint, nullif(btrim(e ->> 'texto'), ''),
         nullif(e ->> 'audio_url', ''), nullif(e ->> 'audio_segundos', '')::numeric
    from jsonb_array_elements(p_paginas) e;

  update public.historias h
     set num_paginas = n,
         portada_url = p_portada,
         proporcion = (select round(p.ancho::numeric / p.alto, 4) from public.historia_paginas p where p.historia_id = p_historia and p.numero = 1),
         estado = case when h.estado = 'procesando' then 'borrador' else h.estado end
   where h.id = p_historia;

  select array_agg(u) into nuevas from (
    select imagen_url u from public.historia_paginas where historia_id = p_historia
    union select imagen_chica_url from public.historia_paginas where historia_id = p_historia
    union select audio_url from public.historia_paginas where historia_id = p_historia and audio_url is not null
    union select p_portada
  ) x;
  return coalesce((select array_agg(v order by v) from unnest(viejas) v where v <> all (nuevas)), '{}');
end $$;

create or replace function public.publicar_historia(p_historia uuid, p_cuando timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $$
declare h public.historias;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into h from public.historias where id = p_historia for update;
  if not found then raise exception 'HISTORIA_NO_EXISTE'; end if;
  if h.num_paginas < 1 or h.portada_url is null then raise exception 'HISTORIA_INCOMPLETA'; end if;
  update public.historias set estado = 'publicada', publicar_en = p_cuando where id = p_historia;
end $$;

create or replace function public.ocultar_historia(p_historia uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.historias set estado = 'oculta' where id = p_historia and estado <> 'procesando';
  if not found then raise exception 'HISTORIA_NO_EXISTE'; end if;
end $$;

create or replace function public.ordenar_historias(p_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.historias h set orden = x.pos
    from unnest(p_ids) with ordinality as x(id, pos)
   where h.id = x.id;
end $$;

create or replace function public.estadisticas_historias(p_dias int default 30)
returns table (historia_id uuid, aperturas bigint, terminadas bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  return query
    select l.historia_id, sum(l.aperturas)::bigint, sum(l.terminadas)::bigint
      from public.historia_lecturas l
     where l.dia > (now() at time zone 'America/Mexico_City')::date - greatest(p_dias, 1)
     group by l.historia_id;
end $$;

-- ── Lecturas (público, anónimo) ─────────────────────────────────────────────
create or replace function public.registrar_lectura(p_slug text, p_evento text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_dia date := (now() at time zone 'America/Mexico_City')::date;
begin
  if p_evento not in ('abrir', 'terminar') then return; end if;
  select id into v_id from public.historias
   where slug = p_slug and public.historia_visible(estado, publicar_en);
  if v_id is null then return; end if;
  insert into public.historia_lecturas as l (historia_id, dia, aperturas, terminadas)
  values (v_id, v_dia, (p_evento = 'abrir')::int, (p_evento = 'terminar')::int)
  on conflict (historia_id, dia) do update
    set aperturas = l.aperturas + excluded.aperturas,
        terminadas = l.terminadas + excluded.terminadas;
end $$;

revoke all on function public.guardar_paginas_historia(uuid, jsonb, text), public.publicar_historia(uuid, timestamptz),
  public.ocultar_historia(uuid), public.ordenar_historias(uuid[]), public.estadisticas_historias(int),
  public.registrar_lectura(text, text) from public, anon, authenticated;
grant execute on function public.guardar_paginas_historia(uuid, jsonb, text), public.publicar_historia(uuid, timestamptz),
  public.ocultar_historia(uuid), public.ordenar_historias(uuid[]), public.estadisticas_historias(int) to authenticated;
grant execute on function public.registrar_lectura(text, text) to anon, authenticated;

commit;

-- Para deshacer (solo si aún no hay cuentos reales):
--   drop function public.registrar_lectura(text, text), public.estadisticas_historias(int), public.ordenar_historias(uuid[]),
--     public.ocultar_historia(uuid), public.publicar_historia(uuid, timestamptz), public.guardar_paginas_historia(uuid, jsonb, text);
--   drop table public.historia_lecturas, public.historia_paginas, public.historias;
--   drop function public.historias_slug(), public.slug_de_texto(text), public.historia_visible(text, timestamptz),
--     public.url_de_historia(text, uuid), public.url_r2_historias();
