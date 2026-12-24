-- ═════════════════════════════════════════════════════════════════════════════
-- Migración 37: el correo de avisos y los datos bancarios dejan de ser públicos
-- Paso 2 de 2. Aplicar DESPUÉS de publicar el sitio y el panel que ya no usan select *.
-- El cliente recibe los datos bancarios por correo (datos_correo, security definer).
-- Una columna nueva en configuracion nace privada: para mostrarla hay que agregarla aquí.
-- ═════════════════════════════════════════════════════════════════════════════

begin;

revoke select on public.configuracion from public, anon, authenticated;
grant select (
  id, nombre_negocio, zona_horaria, whatsapp, correo_contacto, anticipacion_min_horas, anticipacion_max_dias,
  expiracion_pendiente_horas, anticipo_porcentaje, cancelacion_dias_reembolso, cancelacion_comision_pct,
  reprogramacion_min_horas, reprogramaciones_max, confirmacion_automatica, reservaciones_en_linea, actualizado_en,
  instrucciones_pago, retencion_minutos, hora_recordatorio, hora_resumen_diario, sitio_url, max_minutos_extra
) on public.configuracion to anon, authenticated;

commit;

-- Para deshacer: grant select on public.configuracion to anon, authenticated;
