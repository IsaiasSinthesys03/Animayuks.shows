import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Headphones, Maximize, MoonStar, RotateCcw, Share2, Smartphone, Volume2, VolumeX, X } from 'lucide-react'

const ESPERA_MS = 15000

/**
 * Lector de cuentos animados (paquete HTML). El cuento corre en un marco aislado, en otro
 * dominio, y se controla con mensajes (Formato de Historia Animada v1, sección 6).
 */
export default function LectorAnimado({ cuento, cuentos = [], narrarAlAbrir, onCerrar, onProgreso, onAbrirOtro, onTerminar }) {
  const [intento, setIntento] = useState(0)
  const [total, setTotal] = useState(0)
  const [actual, setActual] = useState(0)
  const [narrando, setNarrando] = useState(false)
  const [silencio, setSilencio] = useState(false)
  const [fin, setFin] = useState(false)
  const [error, setError] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const raiz = useRef(null)
  const marco = useRef(null)
  const cerrarRef = useRef(null)
  // Lo que necesita el receptor de mensajes sin volver a suscribirse
  const vivo = useRef({})
  vivo.current = { narrando, silencio, total, onProgreso, onTerminar }

  const enviar = useCallback((tipo, extra) => {
    marco.current?.contentWindow?.postMessage({ fuente: 'animayuks-sitio', version: 1, tipo, ...extra }, new URL(cuento.paquete, window.location.href).origin)
  }, [cuento.paquete])
  const ir = useCallback((n) => {
    if (n >= 1 && n <= vivo.current.total) enviar('ir', { escena: n })
  }, [enviar])

  useEffect(() => {
    let pasar
    const limite = setTimeout(() => setError(true), ESPERA_MS)
    const recibir = (e) => {
      const m = e.data
      if (e.source !== marco.current?.contentWindow || m?.fuente !== 'animayuks-historia') return
      const v = vivo.current
      if (m.tipo === 'listo') {
        const n = Math.max(1, Math.min(80, Number(m.escenas) || 1))
        clearTimeout(limite)
        setTotal(n)
        setError(false)
        v.total = n
        enviar('silencio', { valor: v.silencio })
        enviar('narrar', { valor: v.narrando })
        ir(1)
      } else if (m.tipo === 'escena') {
        const n = Math.max(1, Math.min(v.total, Number(m.escena) || 1))
        clearTimeout(pasar)
        setActual(n)
        setFin(false)
        // El 100 % se marca al terminar, no al llegar a la última escena
        v.onProgreso(Math.min(99, Math.round((n / v.total) * 100)))
      } else if (m.tipo === 'escena-terminada') {
        if (v.narrando && m.escena < v.total) pasar = setTimeout(() => ir(m.escena + 1), 700)
      } else if (m.tipo === 'fin') {
        setFin(true)
        setNarrando(false)
        enviar('narrar', { valor: false })
        v.onProgreso(100)
        v.onTerminar?.()
      } else if (m.tipo === 'error' && !v.total) {
        // Un error antes de empezar impide ver el cuento; uno suelto a la mitad no lo interrumpe
        clearTimeout(limite)
        setError(true)
      }
    }
    window.addEventListener('message', recibir)
    return () => { window.removeEventListener('message', recibir); clearTimeout(limite); clearTimeout(pasar) }
  }, [intento, enviar, ir])

  useEffect(() => { if (narrarAlAbrir) setNarrando(true) }, [narrarAlAbrir])

  useEffect(() => {
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cerrarRef.current?.focus()
    return () => { document.body.style.overflow = antes }
  }, [])

  const cerrar = useCallback(() => { setCerrando(true); setTimeout(onCerrar, 330) }, [onCerrar])
  useEffect(() => {
    const teclas = (e) => {
      if (e.key === 'ArrowRight') ir(actual + 1)
      else if (e.key === 'ArrowLeft') ir(actual - 1)
      else if (e.key === 'Escape') cerrar()
    }
    window.addEventListener('keydown', teclas)
    return () => window.removeEventListener('keydown', teclas)
  }, [ir, actual, cerrar])

  const alternarNarracion = () => { setNarrando(!narrando); enviar('narrar', { valor: !narrando }) }
  const alternarSilencio = () => { setSilencio(!silencio); enviar('silencio', { valor: !silencio }) }
  const reintentar = () => { setError(false); setTotal(0); setActual(0); setIntento((n) => n + 1) }
  const pantallaCompleta = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else raiz.current?.requestFullscreen?.()
  }

  const otro = cuentos.length > 1 ? cuentos[(cuentos.findIndex((c) => c.slug === cuento.slug) + 1) % cuentos.length] : null
  const compartir = `Te comparto este cuento para dormir: “${cuento.titulo}” ${window.location.origin}/historias/${cuento.slug}`

  return (
    <div ref={raiz} className="lector" role="dialog" aria-modal="true" aria-label={cuento.titulo} data-cerrando={cerrando}>
      <div className="animado-barra flex items-center justify-between gap-3 px-3 pt-3 sm:px-6 sm:pt-5">
        <button ref={cerrarRef} type="button" onClick={cerrar} className="lector-boton" aria-label="Cerrar el cuento"><X className="size-5" /></button>
        <p className="min-w-0 flex-1 truncate text-center font-bungee text-sm text-white sm:text-lg">{cuento.titulo}</p>
        <div className="flex gap-2">
          <button type="button" onClick={alternarNarracion} disabled={!total} className="lector-boton !w-auto gap-2 px-3 sm:px-4" aria-pressed={narrando} aria-label={narrando ? 'Detener narración' : 'Escuchar el cuento'}>
            <span className="flex items-center gap-2"><Headphones className="size-5" aria-hidden /><span className="hidden text-sm font-bold sm:inline">{narrando ? 'Narrando' : 'Escuchar'}</span></span>
          </button>
          <button type="button" onClick={alternarSilencio} className="lector-boton" aria-pressed={silencio} aria-label={silencio ? 'Activar sonido' : 'Silenciar'}>
            {silencio ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
          <button type="button" onClick={pantallaCompleta} className="lector-boton hidden sm:grid" aria-label="Pantalla completa"><Maximize className="size-5" /></button>
        </div>
      </div>

      <div className="animado-zona">
        {/* Anuncios solo a los costados y fuera del cuento */}
        <aside aria-label="Publicidad" className="anuncio hidden h-[600px] max-h-full w-[160px] shrink-0 2xl:grid"><span>Espacio<br />publicitario</span></aside>
        <div className="animado-caja">
          <div className="animado-pantalla">
            <iframe
              key={intento}
              ref={marco}
              src={cuento.paquete}
              title={`Cuento animado: ${cuento.titulo}`}
              sandbox="allow-scripts allow-same-origin"
              allow="autoplay"
              referrerPolicy="no-referrer"
            />
            {!total && !error && (
              <div className="animado-aviso" role="status"><MoonStar className="size-10 animate-pulse text-amber-300" aria-hidden /><p>Abriendo el cuento…</p></div>
            )}
            {error && (
              <div className="animado-aviso" role="alert">
                <p>No pudimos abrir este cuento.</p>
                <button type="button" className="boton-oro" onClick={reintentar}><RotateCcw className="size-5" aria-hidden /> Intentar de nuevo</button>
              </div>
            )}
          </div>
        </div>
        <aside aria-label="Publicidad" className="anuncio hidden h-[600px] max-h-full w-[160px] shrink-0 2xl:grid"><span>Espacio<br />publicitario</span></aside>
        <p className="sr-only" aria-live="polite">{!narrando && cuento.escenas[actual - 1]?.texto}</p>
      </div>

      <div className="animado-controles flex min-h-[76px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3">
        <button type="button" onClick={() => ir(actual - 1)} disabled={actual <= 1} className="lector-boton" aria-label="Escena anterior"><ChevronLeft className="size-6" /></button>
        <div className="animado-avance w-32 text-center sm:w-56">
          <p className="text-sm font-bold text-indigo-100">{total ? (fin ? 'Fin' : `Escena ${actual} de ${total}`) : 'Abriendo…'}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-200 to-amber-400 transition-[width] duration-700" style={{ width: total ? `${(actual / total) * 100}%` : 0 }} />
          </div>
        </div>
        <button type="button" onClick={() => ir(actual + 1)} disabled={!total || actual >= total} className="lector-boton" aria-label="Escena siguiente"><ChevronRight className="size-6" /></button>
        {fin && (
          <div className="animado-final flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => ir(1)} className="animado-boton bg-violet-600 text-white"><RotateCcw className="size-4" aria-hidden /> Otra vez</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(compartir)}`} target="_blank" rel="noreferrer" className="animado-boton bg-emerald-700 text-white"><Share2 className="size-4" aria-hidden /> Compartir</a>
            {otro && <button type="button" onClick={() => onAbrirOtro(otro)} className="animado-boton bg-amber-300 text-indigo-950">Siguiente cuento</button>}
          </div>
        )}
      </div>

      <div className="animado-girar" role="status">
        <Smartphone className="animado-girar-icono size-20 text-amber-300" aria-hidden />
        <p className="font-bungee text-xl text-white">Gira tu celular</p>
        <p className="font-semibold text-indigo-200">Este cuento se ve acostado.</p>
        <button type="button" className="boton-vidrio" onClick={cerrar}>Volver a los cuentos</button>
      </div>
    </div>
  )
}
