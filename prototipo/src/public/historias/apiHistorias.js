// Cuentos reales: los que el admin sube desde el panel (imágenes en Cloudflare R2).
// Mientras haya menos de MIN_REALES publicados, se completan con los cuentos de ejemplo.
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { CUENTOS } from './datos'

export const MIN_REALES = 3

const SELECT = 'id, slug, titulo, resumen, personaje, edad, valor, minutos, colores, portada_url, nuevo_hasta, destacado, orden, proporcion, tipo, paquete_url, escenas, historia_paginas(numero, imagen_url, imagen_chica_url, ancho, alto, texto, audio_url, audio_segundos)'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })

/** Convierte una fila de la base al formato que usan el estante y el lector */
export function aCuento(h) {
  const paginas = [...(h.historia_paginas ?? [])].sort((a, b) => a.numero - b.numero)
  return {
    id: h.id,
    real: true,
    slug: h.slug,
    titulo: h.titulo,
    resumen: h.resumen ?? '',
    personaje: h.personaje,
    edad: h.edad,
    valor: h.valor,
    minutos: h.minutos,
    colores: h.colores,
    portada: h.portada_url,
    destacado: h.destacado,
    nuevo: !!h.nuevo_hasta && h.nuevo_hasta >= hoy(),
    // Cuento animado: paquete HTML que se abre en un marco aislado
    paquete: h.tipo === 'animada' ? h.paquete_url : null,
    escenas: h.escenas ?? [],
    paginas: paginas.map((p) => ({
      imagen: p.imagen_url,
      imagenChica: p.imagen_chica_url,
      ancho: p.ancho,
      alto: p.alto,
      texto: p.texto ?? '',
      audio: p.audio_url,
    })),
  }
}

async function obtenerCuentos() {
  const { data, error } = await supabase.from('historias').select(SELECT).order('orden').order('creado_en', { ascending: false })
  if (error) throw error
  return data.map(aCuento).filter((c) => c.paquete || c.paginas.length)
}

/** Estante: reales primero; ejemplos solo mientras haya pocos reales o si la base falla */
export function useCuentos() {
  const [estado, setEstado] = useState({ cuentos: null, reales: 0 })
  useEffect(() => {
    let vivo = true
    obtenerCuentos()
      .then((reales) => vivo && setEstado({ cuentos: reales.length >= MIN_REALES ? reales : [...reales, ...CUENTOS], reales: reales.length }))
      .catch(() => vivo && setEstado({ cuentos: CUENTOS, reales: 0 }))
    return () => { vivo = false }
  }, [])
  return estado
}

/** Cuento destacado: el que marcó el admin; si no hay, uno distinto cada día */
export function cuentoDeLaNoche(cuentos) {
  const marcado = cuentos.find((c) => c.destacado)
  if (marcado) return marcado
  const dia = Math.floor(Date.now() / 86_400_000)
  return cuentos[dia % cuentos.length]
}

/** Estadística anónima (sin datos personales): abrir / terminar, una vez por visita */
const contados = new Set()
export function registrarLectura(cuento, evento) {
  if (!cuento?.real) return
  const clave = `${cuento.slug}:${evento}`
  if (contados.has(clave)) return
  contados.add(clave)
  supabase.rpc('registrar_lectura', { p_slug: cuento.slug, p_evento: evento }).then(() => {}, () => {})
}
