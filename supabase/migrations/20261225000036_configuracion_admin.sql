-- ═════════════════════════════════════════════════════════════════════════════
-- Migración 36: lectura completa de la configuración, solo para el admin
-- Paso 1 de 2 para dejar de mostrar al público datos privados (ver migración 37).
-- ═════════════════════════════════════════════════════════════════════════════

begin;

create function public.configuracion_admin()
returns public.configuracion language plpgsql stable security definer set search_path = '' as $$
declare c public.configuracion;
begin
  if not public.es_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into c from public.configuracion where id = 1;
  return c;
end $$;
revoke all on function public.configuracion_admin() from public, anon, authenticated;
grant execute on function public.configuracion_admin() to authenticated;

commit;

-- Para deshacer: drop function public.configuracion_admin();
