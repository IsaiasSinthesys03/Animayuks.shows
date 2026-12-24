-- ═════════════════════════════════════════════════════════════════════════════
-- Migración 34: los cuentos animados aceptan hasta 80 escenas (antes 40)
-- Los cuentos en PDF siguen con 60 páginas como máximo. Requiere la migración 33.
-- ═════════════════════════════════════════════════════════════════════════════

begin;

alter table public.historias
  drop constraint historias_num_paginas_check,
  add constraint historias_num_paginas_check check (num_paginas between 0 and case when tipo = 'animada' then 80 else 60 end);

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
  if n < 3 or n > 80 then raise exception 'ESCENAS_FUERA_DE_RANGO'; end if;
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

commit;

-- Para deshacer: volver a crear la función de la migración 33 (límite de 40) y el check con 60.
