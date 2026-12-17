-- ═════════════════════════════════════════════════════════════════════════════
-- Migración 31: el panel exige Google Authenticator (verificación en dos pasos)
--
-- Una cuenta admin solo tiene permisos de admin cuando su sesión pasó el código
-- de Google Authenticator (nivel "aal2" en el token de Supabase). Con solo la
-- contraseña (aal1) la base de datos la trata como un usuario sin permisos de admin.
--
-- es_admin() es la única puerta: la usan las reglas de acceso (RLS), el almacenamiento
-- y las funciones del panel, así que este cambio las cubre a todas.
-- Lo que hace el público (leer textos, banners, precios, zonas, horarios) no cambia.
-- ═════════════════════════════════════════════════════════════════════════════

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1 from public.perfiles p
       where p.id = auth.uid() and p.rol = 'admin'
     );
$$;

comment on function public.es_admin() is
  'Admin con sesión verificada por Google Authenticator (aal2). Con solo contraseña devuelve false.';
