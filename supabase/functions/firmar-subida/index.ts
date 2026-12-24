// Edge Function: firmar-subida
// Da permiso temporal al panel para subir o borrar archivos en Cloudflare R2:
// videos de banners y archivos de las Historias (páginas, portada y narración).
// Las llaves de R2 viven solo en los secretos de Supabase y nunca llegan al navegador.
//
// Acciones (POST con JSON). Solo una sesión de admin con Google Authenticator.
//   Banners (igual que antes):
//     { "accion": "subir", "tipo": "video/mp4", "tamano": 123 }            -> { url_subida, url_publica, cabeceras }
//     { "accion": "borrar", "url": "https://media.../landing/banners/x.mp4" } -> { ok: true }
//   Historias:
//     { "accion": "subir-lote", "historia_id": "uuid",
//       "archivos": [{ "contexto": "historia-pagina", "tipo": "image/webp", "tamano": 123 }, ...] }
//                                                                          -> { archivos: [{ url_subida, url_publica, cabeceras }] }
//     { "accion": "borrar-lote", "historia_id": "uuid", "urls": ["https://media.../historias/uuid/p/x.webp"] }
//                                                                          -> { ok: true, borrados: n }
//     { "accion": "borrar-historia", "historia_id": "uuid" }               -> { ok: true, borrados: n }
//   Cuentos animados (paquete .zip ya descomprimido por el panel):
//     { "accion": "subir-paquete", "historia_id": "uuid", "version": "uuid",
//       "archivos": [{ "ruta": "js/historia.js", "tamano": 123 }, ...] }   -> { archivos: [{ url_subida, url_publica, cabeceras }] }
//     { "accion": "limpiar-paquetes", "historia_id": "uuid" }              -> { ok: true, borrados: n }  (deja la versión en uso)
//
//   Espacio usado (barras de Configuración):
//     { "accion": "medir-almacenamiento" }                                 -> { bytes, archivos, parcial, grupos }
//
// El navegador debe enviar en el PUT exactamente las "cabeceras" que devuelve la firma.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { AwsClient } from 'npm:aws4fetch@1'

// ── REGLAS (funciones puras, se prueban sin red) ─────────────────────────────
const MB = 1024 * 1024
export const MAX_LOTE = 130
export const MAX_BORRAR = 300
const MAX_PAGINAS = 50 // de 1,000 archivos cada una, al medir el espacio
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const CACHE_PARA_SIEMPRE = 'public, max-age=31536000, immutable'

type Contexto = {
  tipos: Record<string, string>
  maximo: number
  carpeta: (historia: string) => string
  prefijo?: string
  error: string
  cache?: string
}

export const CONTEXTOS: Record<string, Contexto> = {
  banner: {
    tipos: { 'video/mp4': 'mp4', 'video/webm': 'webm' },
    maximo: 50 * MB,
    carpeta: () => 'landing/banners',
    error: 'Solo se aceptan videos MP4 o WebM de menos de 50 MB.',
  },
  'historia-pagina': {
    tipos: { 'image/webp': 'webp' },
    maximo: 3 * MB,
    carpeta: (h) => `historias/${h}/p`,
    error: 'Cada página debe ser una imagen WebP de menos de 3 MB.',
    cache: CACHE_PARA_SIEMPRE,
  },
  'historia-portada': {
    tipos: { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' },
    maximo: 3 * MB,
    carpeta: (h) => `historias/${h}`,
    prefijo: 'portada-',
    error: 'La portada debe ser WebP, JPG o PNG de menos de 3 MB.',
    cache: CACHE_PARA_SIEMPRE,
  },
  'historia-audio': {
    tipos: { 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg' },
    maximo: 15 * MB,
    carpeta: (h) => `historias/${h}/a`,
    error: 'La narración debe ser MP3, M4A, WebM u OGG de menos de 15 MB.',
    cache: CACHE_PARA_SIEMPRE,
  },
}

// Archivos que puede traer un cuento animado. El tipo lo decide el servidor, no el navegador.
export const TIPOS_PAQUETE: Record<string, string> = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8',
  webp: 'image/webp', avif: 'image/avif', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', woff2: 'font/woff2',
}

export const esUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/** Valida un archivo y decide su ruta. Devuelve { ruta, tipo, cache } o { error } */
export function planearArchivo(contexto: string, tipo: unknown, tamano: unknown, historia: string | null, id: string) {
  const c = CONTEXTOS[contexto]
  if (!c) return { error: 'Tipo de archivo desconocido.' }
  if (contexto !== 'banner' && !esUuid(historia)) return { error: 'Falta el cuento al que pertenece el archivo.' }
  const t = String(tipo ?? '').toLowerCase().split(';')[0].trim()
  const n = Number(tamano)
  const extension = c.tipos[t]
  if (!extension || !Number.isInteger(n) || n <= 0 || n > c.maximo) return { error: c.error }
  return { ruta: `${c.carpeta(historia ?? '')}/${c.prefijo ?? ''}${id}.${extension}`, tipo: t, tamano: n, cache: c.cache }
}

/** Valida un archivo de un cuento animado y decide su ruta dentro de la versión */
export function planearPaquete(rutaRelativa: unknown, tamano: unknown, historia: string, version: unknown) {
  if (!esUuid(historia) || !esUuid(version)) return { error: 'Falta el cuento al que pertenece el archivo.' }
  const ruta = String(rutaRelativa ?? '')
  const n = Number(tamano)
  const extension = ruta.match(/\.([a-z0-9]+)$/)?.[1] ?? ''
  const tipo = Object.hasOwn(TIPOS_PAQUETE, extension) ? TIPOS_PAQUETE[extension] : null
  // Sin "..", sin carpetas ocultas, en minúsculas y sin espacios
  if (!tipo || ruta.length > 160 || !/^([a-z0-9_][a-z0-9._-]*\/)*[a-z0-9_][a-z0-9._-]*$/.test(ruta) || ruta.includes('..')) {
    return { error: `El archivo "${ruta.slice(0, 80)}" no se permite en un cuento animado.` }
  }
  if (!Number.isInteger(n) || n <= 0 || n > 15 * MB) return { error: `"${ruta}" está vacío o pesa más de 15 MB.` }
  return { ruta: `historias/${historia}/v/${version}/${ruta}`, tipo, tamano: n, cache: CACHE_PARA_SIEMPRE }
}

/** Convierte una URL pública en la ruta dentro del bucket, solo si es de banners o del cuento indicado */
export function rutaBorrable(url: unknown, publica: string, historia: string | null): string | null {
  const u = String(url ?? '')
  if (!u.startsWith(`${publica}/`) || u.includes('..') || u.includes('?') || u.includes('#')) return null
  const ruta = u.slice(publica.length + 1)
  if (historia === null) return /^landing\/banners\/[A-Za-z0-9._-]+$/.test(ruta) ? ruta : null
  if (!esUuid(historia)) return null
  const patron = new RegExp(`^historias/${historia}/((p|a)/)?[A-Za-z0-9._-]+$`)
  return patron.test(ruta) ? ruta : null
}

/** Saca las llaves (Key) de una respuesta XML de ListObjectsV2 */
export function llavesDeListado(xml: string): { llaves: string[]; siguiente: string | null } {
  const llaves = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1].replace(/&amp;/g, '&'))
  const truncado = /<IsTruncated>true<\/IsTruncated>/.test(xml)
  const sig = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1] ?? null
  return { llaves, siguiente: truncado ? sig : null }
}
/** Suma tamaños de una respuesta XML de ListObjectsV2, separados por carpeta */
export function pesosDeListado(xml: string) {
  const pesos = { banners: { bytes: 0, archivos: 0 }, historias: { bytes: 0, archivos: 0 }, otros: { bytes: 0, archivos: 0 } }
  for (const [, c] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const llave = c.match(/<Key>([^<]*)<\/Key>/)?.[1] ?? ''
    const bytes = Number(c.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0)
    const g = llave.startsWith('landing/banners/') ? 'banners' : llave.startsWith('historias/') ? 'historias' : 'otros'
    pesos[g].bytes += bytes
    pesos[g].archivos += 1
  }
  return pesos
}
// ── FIN REGLAS ───────────────────────────────────────────────────────────────

const ORIGENES = [
  'https://animayuks.com', 'https://www.animayuks.com', 'https://admin-animayuks.onrender.com',
  'http://localhost:5173', 'http://localhost:5174',
]
const VIGENCIA_SEGUNDOS = 600

const cabeceras = (origen: string | null) => ({
  'Access-Control-Allow-Origin': origen && ORIGENES.includes(origen) ? origen : ORIGENES[0],
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
})

/** Borra varias rutas de R2, de 10 en 10. Un 404 cuenta como borrado. */
async function borrarRutas(r2: AwsClient, base: string, rutas: string[]) {
  let fallidos = 0
  for (let i = 0; i < rutas.length; i += 10) {
    const resultados = await Promise.all(
      rutas.slice(i, i + 10).map((r) => r2.fetch(`${base}/${r}`, { method: 'DELETE' }).catch(() => null)),
    )
    fallidos += resultados.filter((x) => !x || (!x.ok && x.status !== 404)).length
  }
  return fallidos
}

Deno.serve(async (req) => {
  const origen = req.headers.get('origin')
  const responder = (cuerpo: unknown, estado = 200) =>
    new Response(JSON.stringify(cuerpo), {
      status: estado,
      headers: { ...cabeceras(origen), 'Content-Type': 'application/json' },
    })

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cabeceras(origen) })
  if (req.method !== 'POST') return responder({ error: 'Método no permitido.' }, 405)

  // Solo una sesión real con rol de administrador (desde la migración 31 exige Google Authenticator)
  const autorizacion = req.headers.get('Authorization') ?? ''
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  })
  const { data: sesion, error: errorSesion } = await supabase.auth.getUser(autorizacion.replace(/^Bearer\s+/i, ''))
  if (errorSesion || !sesion.user) return responder({ error: 'Inicia sesión para continuar.' }, 401)
  const { data: esAdmin, error: errorRol } = await supabase.rpc('es_admin')
  if (errorRol || esAdmin !== true) return responder({ error: 'Solo un administrador puede hacer esto.' }, 403)

  let cuerpo: Record<string, unknown>
  try {
    cuerpo = await req.json()
  } catch {
    return responder({ error: 'Solicitud inválida.' }, 400)
  }

  const cuenta = Deno.env.get('R2_ACCOUNT_ID')
  const llave = Deno.env.get('R2_ACCESS_KEY_ID')
  const secreto = Deno.env.get('R2_SECRET_ACCESS_KEY')
  const bucket = Deno.env.get('R2_BUCKET')
  const publica = Deno.env.get('R2_PUBLIC_URL')?.replace(/\/+$/, '')
  if (!cuenta || !llave || !secreto || !bucket || !publica) {
    return responder({ error: 'El almacenamiento de archivos no está configurado.' }, 500)
  }

  const r2 = new AwsClient({ accessKeyId: llave, secretAccessKey: secreto, service: 's3', region: 'auto' })
  // R2_ENDPOINT solo se usa en el entorno local de pruebas
  const servidor = Deno.env.get('R2_ENDPOINT')?.replace(/\/+$/, '') || `https://${cuenta}.r2.cloudflarestorage.com`
  const base = `${servidor}/${bucket}`

  // Firma un PUT para una ruta: el permiso solo sirve para ese archivo, tipo, tamaño y caché
  const firmar = async (plan: { ruta: string; tipo: string; tamano: number; cache?: string }) => {
    const url = new URL(`${base}/${plan.ruta}`)
    url.searchParams.set('X-Amz-Expires', String(VIGENCIA_SEGUNDOS))
    const encabezados: Record<string, string> = { 'content-type': plan.tipo, 'content-length': String(plan.tamano) }
    if (plan.cache) encabezados['cache-control'] = plan.cache
    const firmada = await r2.sign(new Request(url, { method: 'PUT', headers: encabezados }), {
      aws: { signQuery: true, allHeaders: true },
    })
    const paraNavegador: Record<string, string> = { 'Content-Type': plan.tipo }
    if (plan.cache) paraNavegador['Cache-Control'] = plan.cache
    return { url_subida: firmada.url, url_publica: `${publica}/${plan.ruta}`, cabeceras: paraNavegador }
  }

  const historia = cuerpo.historia_id === undefined ? null : String(cuerpo.historia_id)

  // ── Banners: igual que antes ───────────────────────────────────────────────
  if (cuerpo.accion === 'subir') {
    const plan = planearArchivo('banner', cuerpo.tipo, cuerpo.tamano, null, crypto.randomUUID())
    if ('error' in plan) return responder({ error: plan.error }, 400)
    return responder(await firmar(plan))
  }

  if (cuerpo.accion === 'borrar') {
    const ruta = rutaBorrable(cuerpo.url, publica, null)
    if (!ruta) return responder({ error: 'Ese archivo no se puede borrar.' }, 400)
    const fallidos = await borrarRutas(r2, base, [ruta])
    if (fallidos) return responder({ error: 'No se pudo borrar el video.' }, 502)
    return responder({ ok: true })
  }

  // ── Espacio usado en todo el bucket ────────────────────────────────────────
  if (cuerpo.accion === 'medir-almacenamiento') {
    const grupos = pesosDeListado('')
    let token: string | null = null
    let paginas = 0
    do {
      const url = new URL(base)
      url.searchParams.set('list-type', '2')
      if (token) url.searchParams.set('continuation-token', token)
      const r = await r2.fetch(url.toString()).catch(() => null)
      if (!r?.ok) return responder({ error: 'No se pudo medir Cloudflare.' }, 502)
      const xml = await r.text()
      for (const [g, p] of Object.entries(pesosDeListado(xml))) {
        const suma = grupos[g as keyof typeof grupos]
        suma.bytes += p.bytes
        suma.archivos += p.archivos
      }
      token = llavesDeListado(xml).siguiente
      paginas += 1
    } while (token && paginas < MAX_PAGINAS)
    const total = Object.values(grupos)
    return responder({
      bytes: total.reduce((t, g) => t + g.bytes, 0),
      archivos: total.reduce((t, g) => t + g.archivos, 0),
      parcial: !!token,
      grupos,
    })
  }

  // ── Historias ──────────────────────────────────────────────────────────────
  if (!esUuid(historia)) return responder({ error: 'Falta el cuento.' }, 400)

  if (cuerpo.accion === 'subir-lote') {
    const archivos = Array.isArray(cuerpo.archivos) ? cuerpo.archivos : []
    if (archivos.length < 1 || archivos.length > MAX_LOTE) {
      return responder({ error: `Se pueden subir de 1 a ${MAX_LOTE} archivos por vez.` }, 400)
    }
    // El cuento debe existir (evita carpetas basura en R2)
    const { data: cuento, error: errorCuento } = await supabase.from('historias').select('id').eq('id', historia).maybeSingle()
    if (errorCuento) return responder({ error: 'No se pudo revisar el cuento.' }, 502)
    if (!cuento) return responder({ error: 'Ese cuento no existe.' }, 404)

    const planes = []
    for (const a of archivos as Record<string, unknown>[]) {
      const contexto = String(a?.contexto ?? '')
      if (contexto === 'banner') return responder({ error: 'Los videos de banners se suben por separado.' }, 400)
      const plan = planearArchivo(contexto, a?.tipo, a?.tamano, historia, crypto.randomUUID())
      if ('error' in plan) return responder({ error: plan.error }, 400)
      planes.push(plan)
    }
    return responder({ archivos: await Promise.all(planes.map(firmar)) })
  }

  if (cuerpo.accion === 'borrar-lote') {
    const urls = Array.isArray(cuerpo.urls) ? cuerpo.urls : []
    if (urls.length > MAX_BORRAR) return responder({ error: `Se pueden borrar hasta ${MAX_BORRAR} archivos por vez.` }, 400)
    const rutas = urls.map((u) => rutaBorrable(u, publica, historia))
    if (rutas.some((r) => r === null)) return responder({ error: 'Alguno de esos archivos no pertenece a este cuento.' }, 400)
    const fallidos = await borrarRutas(r2, base, rutas as string[])
    if (fallidos) return responder({ error: `No se pudieron borrar ${fallidos} archivos.` }, 502)
    return responder({ ok: true, borrados: rutas.length })
  }

  if (cuerpo.accion === 'subir-paquete') {
    const archivos = Array.isArray(cuerpo.archivos) ? cuerpo.archivos : []
    if (archivos.length < 1 || archivos.length > MAX_LOTE) {
      return responder({ error: `Se pueden subir de 1 a ${MAX_LOTE} archivos por vez.` }, 400)
    }
    const { data: cuento, error: errorCuento } = await supabase.from('historias').select('tipo').eq('id', historia).maybeSingle()
    if (errorCuento) return responder({ error: 'No se pudo revisar el cuento.' }, 502)
    if (cuento?.tipo !== 'animada') return responder({ error: 'Ese cuento animado no existe.' }, 404)
    const planes = []
    for (const a of archivos as Record<string, unknown>[]) {
      const plan = planearPaquete(a?.ruta, a?.tamano, historia, cuerpo.version)
      if ('error' in plan) return responder({ error: plan.error }, 400)
      planes.push(plan)
    }
    return responder({ archivos: await Promise.all(planes.map(firmar)) })
  }

  // Todas las rutas guardadas bajo una carpeta (null si R2 falla)
  const listar = async (prefijo: string): Promise<string[] | null> => {
    const rutas: string[] = []
    let token: string | null = null
    do {
      const url = new URL(base)
      url.searchParams.set('list-type', '2')
      url.searchParams.set('prefix', prefijo)
      if (token) url.searchParams.set('continuation-token', token)
      const r = await r2.fetch(url.toString())
      if (!r.ok) return null
      const { llaves, siguiente } = llavesDeListado(await r.text())
      rutas.push(...llaves.filter((k) => k.startsWith(prefijo)))
      token = siguiente
    } while (token && rutas.length < 5000)
    return rutas
  }

  if (cuerpo.accion === 'limpiar-paquetes' || cuerpo.accion === 'borrar-historia') {
    let carpeta = `historias/${historia}/`
    let conservar: string | null = null
    const { data: cuento, error: errorCuento } = await supabase.from('historias').select('paquete_url').eq('id', historia).maybeSingle()
    if (errorCuento) return responder({ error: 'No se pudo revisar el cuento.' }, 502)
    if (cuerpo.accion === 'borrar-historia') {
      // Se llama después de borrar el cuento de la base: borra toda su carpeta
      if (cuento) return responder({ error: 'Primero hay que borrar el cuento.' }, 409)
    } else {
      // La versión en uso se lee de la base, no del navegador
      const version = String(cuento?.paquete_url ?? '').match(/\/v\/([0-9a-f-]{36})\/index\.html$/)?.[1]
      if (!version) return responder({ ok: true, borrados: 0 })
      carpeta += 'v/'
      conservar = `${carpeta}${version}/`
    }
    const encontradas = await listar(carpeta)
    if (!encontradas) return responder({ error: 'No se pudo revisar la carpeta del cuento.' }, 502)
    const rutas = encontradas.filter((r) => !conservar || !r.startsWith(conservar))
    const fallidos = await borrarRutas(r2, base, rutas)
    if (fallidos) return responder({ error: `No se pudieron borrar ${fallidos} archivos.` }, 502)
    return responder({ ok: true, borrados: rutas.length })
  }

  return responder({ error: 'Acción desconocida.' }, 400)
})
