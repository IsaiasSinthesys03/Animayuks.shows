-- ═════════════════════════════════════════════════════════════════════════════
-- Migración 33: cuentos animados (paquete .zip en HTML)
-- Además de los cuentos en PDF, un cuento puede ser "animada": un paquete HTML que
-- vive en R2, en historias/{id}/v/{version}/index.html, y se abre en un marco aislado.
-- Cada subida es una versión nueva; la vieja se borra de R2 después de guardar.
-- Requiere la migración 32.
-- ═════════════════════════════════════════════════════════════════════════════

begin;

alter table public.historias
  add column tipo text not null default 'pdf' check (tipo in ('pdf', 'animada')),
  add column paquete_url text,
  add column escenas jsonb not null default '[]' check (jsonb_typeof(escenas) = 'array'),
  add constraint historias_paquete_propio check (
    paquete_url is null or (
      tipo = 'animada'
      and public.url_de_historia(paquete_url, id)
      and paquete_url ~ '/v/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/index\.html$')),
  add constraint historias_animada_completa check (
    not (tipo = 'animada' and estado = 'publicada' and paquete_url is null));

comment on column public.historias.tipo is 'pdf: páginas en historia_paginas. animada: paquete HTML en paquete_url.';
comment on column public.historias.escenas is 'Solo animadas: [{"texto": "..."}] de cada escena, para lectores de pantalla.';

-- Guarda la versión recién subida de un cuento animado (todo o nada)
create or replace function public.guardar_paquete_historia(p_historia uuid, p_paquete text, p_portada text, p_escenas jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  h public.historias;
  n int;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into h from public.historias where id = p_historia for update;
  if not found then raise exception 'HISTORIA_NO_EXISTE'; end if;
  if h.tipo <> 'animada' then raise exception 'TIPO_INCORRECTO'; end if;
  if p_paquete is null then raise exception 'PAQUETE_INVALIDO'; end if;
  if p_portada is null or not public.url_de_historia(p_portada, p_historia) then raise exception 'PORTADA_INVALIDA'; end if;
  if p_escenas is null or jsonb_typeof(p_escenas) <> 'array' then raise exception 'ESCENAS_INVALIDAS'; end if;
  n := jsonb_array_length(p_escenas);
  if n < 3 or n > 40 then raise exception 'ESCENAS_FUERA_DE_RANGO'; end if;
  if exists (select 1 from jsonb_array_elements(p_escenas) e
              where length(btrim(coalesce(e ->> 'texto', ''))) not between 1 and 2000) then
    raise exception 'ESCENA_SIN_TEXTO';
  end if;

  update public.historias
     set paquete_url = p_paquete,
         portada_url = p_portada,
         num_paginas = n,
         escenas = (select jsonb_agg(jsonb_build_object('texto', btrim(e ->> 'texto')) order by i)
                      from jsonb_array_elements(p_escenas) with ordinality as x(e, i)),
         estado = case when estado = 'procesando' then 'borrador' else estado end
   where id = p_historia;
end $$;

revoke all on function public.guardar_paquete_historia(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.guardar_paquete_historia(uuid, text, text, jsonb) to authenticated;

commit;

-- Para deshacer (solo si no hay cuentos animados):
--   drop function public.guardar_paquete_historia(uuid, text, text, jsonb);
--   alter table public.historias drop constraint historias_animada_completa, drop constraint historias_paquete_propio,
--     drop column escenas, drop column paquete_url, drop column tipo;
