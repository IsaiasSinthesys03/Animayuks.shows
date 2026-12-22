import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Headphones, Maximize, RotateCcw, Share2, Volume2, VolumeX, X } from 'lucide-react'
import { EDADES, PERSONAJES } from './datos'
import Escena from './Escena'
import Portada from './Portada'

const VUELO_MS = 900
const reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Sonido suave de hoja: ruido filtrado que barre de grave a agudo */
function useSonidoHoja(activo) {
  const ctx = useRef(null)
  return useCallback(() => {
    if (!activo) return
    try {
      ctx.current ??= new (window.AudioContext || window.webkitAudioContext)()
      const ac = ctx.current
      const dur = 0.45
      const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
      const src = ac.createBufferSource()
      src.buffer = buf
      const f = ac.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 0.8
      f.frequency.setValueAtTime(700, ac.currentTime)
      f.frequency.exponentialRampToValueAtTime(3200, ac.currentTime + dur)
      const g = ac.createGain()
      g.gain.setValueAtTime(0, ac.currentTime)
      g.gain.linearRampToValueAtTime(0.16, ac.currentTime + 0.06)
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur)
      src.connect(f).connect(g).connect(ac.destination)
      src.start()
    } catch { /* sin audio, no pasa nada */ }
  }, [activo])
}

/** Tamaño del libro según la pantalla: doble página en computadora, una en teléfono */
function useTamano() {
  const calcular = () => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const doble = vw >= 900
    const rieles = vw >= 1280 ? 2 * 200 : 0
    const anchoLibre = vw - rieles - (doble ? 64 : 24)
    const altoLibre = vh - (doble ? 190 : 170)
    if (doble) {
      let ph = Math.min(altoLibre, 700)
      let pw = ph * 0.75
      if (pw * 2 > anchoLibre) { pw = anchoLibre / 2; ph = pw / 0.75 }
      return { doble, pw: Math.floor(pw), ph: Math.floor(ph) }
    }
    let pw = Math.min(anchoLibre, altoLibre * 0.72)
    return { doble, pw: Math.floor(pw), ph: Math.floor(pw / 0.72) }
  }
  const [t, setT] = useState(calcular)
  useEffect(() => {
    const f = () => setT(calcular())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return t
}

function Pagina({ pagina, cuento, leyendo, alPasar, onRepetir, onOtro, otro }) {
  const { tipo } = pagina
  const estilo = { '--de': cuento.colores.de, '--a': cuento.colores.a, '--acento-fuerte': cuento.colores.de }
  if (tipo === 'portada') return <Portada cuento={cuento} />
  if (tipo === 'guarda') {
    return (
      <div className="guarda" style={estilo}>
        {PERSONAJES[cuento.personaje] && <img src={PERSONAJES[cuento.personaje].imagen} alt="" className="mx-auto w-[34cqw] drop-shadow-xl" draggable="false" />}
        <p className="font-bungee text-[7cqw] leading-tight text-white">{cuento.titulo}</p>
        <p className="text-[4.4cqw] font-bold opacity-80">Un cuento de Animayuks sobre la {cuento.valor.toLowerCase()}</p>
        <p className="mt-[4cqh] text-[4cqw] font-bold opacity-70">Este libro pertenece a:</p>
        <p className="mx-auto w-[70%] border-b-2 border-dashed border-white/40 pb-[3cqh]" />
      </div>
    )
  }
  if (tipo === 'pagina' && pagina.imagen) {
    // Página real: la ilustración del PDF ya trae el texto; el texto va oculto para lectores de pantalla
    return (
      <div className={`pagina-pdf ${leyendo ? 'leyendo' : ''}`}>
        <img
          src={pagina.imagen}
          srcSet={pagina.imagenChica ? `${pagina.imagenChica} 800w, ${pagina.imagen} 1600w` : undefined}
          sizes="(min-width: 900px) 45vw, 92vw"
          alt=""
          className="size-full object-contain"
          draggable="false"
          decoding="async"
        />
        {pagina.texto && <p className="sr-only">{pagina.texto}</p>}
        {alPasar && <span className="esquina" aria-hidden />}
      </div>
    )
  }
  if (tipo === 'pagina') {
    return (
      <div className={leyendo ? 'leyendo' : ''} style={estilo}>
        <div className="pagina-escena"><Escena escena={pagina.escena} personaje={cuento.personaje} colores={cuento.colores} /></div>
        <div className="pagina-texto"><p>{pagina.texto}</p></div>
        <p className="pagina-numero">{pagina.n}</p>
        {alPasar && <span className="esquina" aria-hidden />}
      </div>
    )
  }
  if (tipo === 'fin') {
    const texto = `Te comparto este cuento para dormir: “${cuento.titulo}” ${window.location.origin}/historias/${cuento.slug}`
    return (
      <div className="fin">
        {[0, 1, 2].map((i) => <span key={i} className="zzz text-[7cqw]" style={{ left: `${30 + i * 16}%`, top: '14%', '--d': `${i * 0.9}s` }} aria-hidden>z</span>)}
        <p className="fin-titulo">Fin</p>
        <p className="text-[5.4cqw] font-bold">Buenas noches, que sueñes bonito.</p>
        <div className="mt-[2cqh] grid w-full justify-items-center gap-[1.6cqh]" onClick={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" onClick={onRepetir} className="fin-boton bg-violet-600 text-white"><RotateCcw className="size-4" aria-hidden /> Leer otra vez</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer" className="fin-boton bg-emerald-500 text-white"><Share2 className="size-4" aria-hidden /> Compartir por WhatsApp</a>
          {otro && <button type="button" onClick={() => onOtro(otro)} className="fin-boton bg-amber-300 text-indigo-950">Siguiente: {otro.titulo}</button>}
        </div>
      </div>
    )
  }
  if (tipo === 'contra') {
    return (
      <div className="guarda" style={estilo}>
        <p className="text-[4.6cqw] leading-relaxed font-semibold">{cuento.resumen}</p>
        <p className="mt-[3cqh] text-[4cqw] font-bold opacity-75">{EDADES.find((e) => e.id === cuento.edad)?.texto} · {cuento.minutos} min</p>
        <img src="/landing/logo-320.webp" alt="Animayuks" className="mx-auto mt-[5cqh] w-[46cqw]" draggable="false" />
      </div>
    )
  }
  if (tipo === 'vineta') {
    return (
      <div className="fin" style={{ background: '#fffaf0' }}>
        <img src={(PERSONAJES[cuento.personaje] ?? PERSONAJES.lolita).imagen} alt="" className="w-[40cqw] opacity-90" draggable="false" />
        {[0, 1, 2].map((i) => <span key={i} className="zzz text-[6cqw]" style={{ left: `${56 + i * 6}%`, top: '30%', '--d': `${i * 0.9}s` }} aria-hidden>z</span>)}
      </div>
    )
  }
  return <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,#fffaf0_0_28px,#f3ead6_28px_29px)]" />
}

export default function Lector({ cuento, cuentos = [], origen, narrarAlAbrir, onCerrar, onProgreso, onAbrirOtro, onTerminar }) {
  const { doble, pw, ph } = useTamano()
  const [hoja, setHoja] = useState(0)
  const [enVuelo, setEnVuelo] = useState(null)
  const [sonido, setSonido] = useState(true)
  const [narrando, setNarrando] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const raiz = useRef(null)
  const mover = useRef(null)
  const cerrarRef = useRef(null)
  const toque = useRef(null)
  const sonar = useSonidoHoja(sonido)

  // Páginas: portada, guarda, cuento, fin, (viñeta si hace falta para cuadrar) y contraportada
  const paginas = useMemo(() => {
    const p = [{ tipo: 'portada' }, { tipo: 'guarda' }, ...cuento.paginas.map((x, i) => ({ tipo: 'pagina', ...x, n: i + 1 })), { tipo: 'fin' }]
    if ((p.length + 1) % 2) p.push({ tipo: 'vineta' })
    p.push({ tipo: 'contra' })
    return p
  }, [cuento])

  // En doble página cada hoja tiene dos caras; en una página, cada hoja es una página
  const hojas = useMemo(() => (doble
    ? Array.from({ length: paginas.length / 2 }, (_, k) => [paginas[2 * k], paginas[2 * k + 1]])
    : paginas.slice(0, -1).map((p) => [p, { tipo: 'reverso' }])), [doble, paginas])
  const total = hojas.length
  const ultima = doble ? total : total - 1

  // Al cambiar de modo, conservar la página aproximada
  const modoPrevio = useRef(doble)
  useEffect(() => {
    if (modoPrevio.current === doble) return
    setHoja((h) => (doble ? Math.ceil(h / 2) : Math.max(0, h * 2 - 1)))
    modoPrevio.current = doble
  }, [doble])

  const visibles = doble ? [paginas[2 * hoja - 1], paginas[2 * hoja]].filter(Boolean) : [paginas[hoja]]
  const otro = cuentos.length > 1 ? cuentos[(cuentos.findIndex((c) => c.slug === cuento.slug) + 1) % cuentos.length] : null

  const ir = useCallback((nueva) => {
    const destino = Math.max(0, Math.min(ultima, nueva))
    if (destino === hoja) return
    setEnVuelo(destino > hoja ? hoja : destino)
    setHoja(destino)
    sonar()
    setTimeout(() => setEnVuelo(null), VUELO_MS)
  }, [hoja, ultima, sonar])
  const siguiente = useCallback(() => ir(hoja + 1), [ir, hoja])
  const anterior = useCallback(() => ir(hoja - 1), [ir, hoja])

  // Progreso guardado (porcentaje de páginas del cuento)
  useEffect(() => {
    const leidas = visibles.filter((p) => p?.tipo === 'pagina').map((p) => p.n)
    const fin = visibles.some((p) => p?.tipo === 'fin' || p?.tipo === 'contra' || p?.tipo === 'vineta')
    if (fin) { onProgreso(100); onTerminar?.() }
    else if (leidas.length) onProgreso(Math.round((Math.max(...leidas) / cuento.paginas.length) * 100))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoja, doble])

  // Vuelo de entrada: el libro sale de la portada que se tocó
  useLayoutEffect(() => {
    const el = mover.current
    const tapa = raiz.current?.querySelector('[data-hoja="0"] .cara-frente')
    let abrirT
    if (el && tapa && origen && !reducirMovimiento()) {
      const r = tapa.getBoundingClientRect()
      const s = origen.w / r.width
      el.animate(
        [
          { transform: `translate(${origen.x - r.x}px, ${origen.y - r.y}px) scale(${s})`, transformOrigin: 'top left' },
          { transform: 'none', transformOrigin: 'top left' },
        ],
        { duration: 750, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      )
    }
    abrirT = setTimeout(() => ir(1), origen && !reducirMovimiento() ? 950 : 400)
    cerrarRef.current?.focus()
    return () => clearTimeout(abrirT)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Bloquear el desplazamiento de la página de fondo
  useEffect(() => {
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = antes; window.speechSynthesis?.cancel() }
  }, [])

  const cerrar = useCallback(() => {
    window.speechSynthesis?.cancel()
    setCerrando(true)
    setTimeout(onCerrar, 330)
  }, [onCerrar])

  useEffect(() => {
    const teclas = (e) => {
      if (e.key === 'ArrowRight') siguiente()
      else if (e.key === 'ArrowLeft') anterior()
      else if (e.key === 'Escape') cerrar()
    }
    window.addEventListener('keydown', teclas)
    return () => window.removeEventListener('keydown', teclas)
  }, [siguiente, anterior, cerrar])

  // Narración: el audio que grabó el admin para cada página; si no hay, la voz del navegador lee el texto.
  // En doble página se narran las dos páginas visibles, una tras otra, y luego se pasa la hoja.
  const paginasVisibles = visibles.filter((p) => p?.tipo === 'pagina')
  useEffect(() => {
    const voz = window.speechSynthesis
    if (!narrando) return undefined
    voz?.cancel()
    const cola = paginasVisibles.filter((p) => p.audio || (p.texto && voz))
    if (!cola.length) {
      if (hoja < ultima && visibles.every((p) => p?.tipo !== 'fin')) {
        const t = setTimeout(siguiente, 1200)
        return () => clearTimeout(t)
      }
      setNarrando(false)
      return undefined
    }
    let vivo = true
    let audio = null
    const reproducir = (k) => {
      if (!vivo) return
      if (k >= cola.length) { setTimeout(() => vivo && siguiente(), 700); return }
      const p = cola[k]
      const despues = () => vivo && setTimeout(() => reproducir(k + 1), 350)
      if (p.audio) {
        audio = new Audio(p.audio)
        audio.onended = despues
        audio.onerror = () => { audio = null; if (p.texto && voz) hablar(p.texto, despues); else despues() }
        audio.play().catch(() => vivo && setNarrando(false)) // el navegador bloqueó el audio sin un toque
      } else hablar(p.texto, despues)
    }
    const hablar = (texto, despues) => {
      const u = new SpeechSynthesisUtterance(texto)
      u.lang = 'es-MX'
      u.rate = 0.9
      u.pitch = 1.1
      const es = voz.getVoices().find((v) => v.lang === 'es-MX') ?? voz.getVoices().find((v) => v.lang.startsWith('es'))
      if (es) u.voice = es
      u.onend = despues
      voz.speak(u)
    }
    const t = setTimeout(() => reproducir(0), enVuelo !== null ? VUELO_MS : 150)
    return () => { vivo = false; clearTimeout(t); voz?.cancel(); if (audio) { audio.onended = null; audio.onerror = null; audio.pause() } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [narrando, hoja])

  const puedeNarrar = 'speechSynthesis' in window || cuento.paginas.some((p) => p.audio)

  useEffect(() => {
    if (narrarAlAbrir && puedeNarrar) setNarrando(true)
  }, [narrarAlAbrir])

  const pantallaCompleta = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else raiz.current?.requestFullscreen?.()
  }

  // Deslizar con el dedo
  const alTocar = (e) => { toque.current = { x: e.clientX, y: e.clientY } }
  const alSoltar = (e) => {
    if (!toque.current) return
    const dx = e.clientX - toque.current.x
    const dy = e.clientY - toque.current.y
    toque.current = null
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) siguiente()
      else anterior()
    } else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      const r = e.currentTarget.getBoundingClientRect()
      if (e.clientX - r.left > r.width / 2) siguiente()
      else anterior()
    }
  }

  // Desplazamiento del libro cerrado: la portada (o la contraportada) queda al centro
  const corrimiento = doble ? (hoja === 0 ? -pw / 2 : hoja === total ? pw / 2 : 0) : 0
  const paginaActual = visibles.filter((p) => p?.tipo === 'pagina').map((p) => p.n)
  const rotulo = paginaActual.length
    ? `Página ${paginaActual.join('–')} de ${cuento.paginas.length}`
    : hoja === 0 ? 'Portada' : visibles.some((p) => p?.tipo === 'fin') ? 'Fin' : visibles.some((p) => p?.tipo === 'guarda') ? 'Inicio' : 'Contraportada'

  return (
    <div ref={raiz} className="lector" role="dialog" aria-modal="true" aria-label={cuento.titulo} data-cerrando={cerrando}>
      <div className="flex items-center justify-between gap-3 px-3 pt-3 sm:px-6 sm:pt-5">
        <button ref={cerrarRef} type="button" onClick={cerrar} className="lector-boton" aria-label="Cerrar el cuento"><X className="size-5" /></button>
        <p className="min-w-0 flex-1 truncate text-center font-bungee text-sm text-white sm:text-lg">{cuento.titulo}</p>
        <div className="flex gap-2">
          {puedeNarrar && (
            <button type="button" onClick={() => setNarrando((n) => !n)} className="lector-boton !w-auto gap-2 px-3 sm:px-4" aria-pressed={narrando} aria-label={narrando ? 'Detener narración' : 'Escuchar el cuento'}>
              <span className="flex items-center gap-2">
                {narrando ? <span className="ondas flex h-4 items-center" aria-hidden><span /><span style={{ animationDelay: '0.15s' }} /><span style={{ animationDelay: '0.3s' }} /></span> : <Headphones className="size-5" aria-hidden />}
                <span className="hidden text-sm font-bold sm:inline">{narrando ? 'Narrando' : 'Escuchar'}</span>
              </span>
            </button>
          )}
          <button type="button" onClick={() => setSonido((s) => !s)} className="lector-boton" aria-pressed={!sonido} aria-label={sonido ? 'Silenciar las hojas' : 'Activar sonido de hojas'}>
            {sonido ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
          </button>
          <button type="button" onClick={pantallaCompleta} className="lector-boton hidden sm:grid" aria-label="Pantalla completa"><Maximize className="size-5" /></button>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center">
        {/* Anuncios solo a los costados, lejos del libro y de los botones */}
        <aside aria-label="Publicidad" className="anuncio absolute top-1/2 left-5 hidden h-[600px] w-[160px] -translate-y-1/2 xl:grid"><span>Espacio<br />publicitario</span></aside>
        <aside aria-label="Publicidad" className="anuncio absolute top-1/2 right-5 hidden h-[600px] w-[160px] -translate-y-1/2 xl:grid"><span>Espacio<br />publicitario</span></aside>

        <div ref={mover}>
          <div
            className={`libro ${doble ? '' : 'solo'} touch-pan-y select-none`}
            style={{ width: doble ? pw * 2 : pw, height: ph, transform: `translateX(${corrimiento}px)` }}
            onPointerDown={alTocar}
            onPointerUp={alSoltar}
          >
            <span className="libro-sombra" aria-hidden />
            {hojas.map(([frente, reverso], i) => {
              const volteada = i < hoja
              const z = enVuelo === i ? total + 5 : volteada ? i + 1 : total - i
              const cerca = Math.abs(i - hoja) <= 2
              return (
                <div
                  key={i}
                  data-hoja={i}
                  className={`hoja ${volteada ? 'volteada' : ''} ${doble ? '' : 'sola'} ${enVuelo === i ? 'en-vuelo' : ''}`}
                  style={{ left: doble ? pw : 0, width: pw, zIndex: z }}
                  aria-hidden={!(i === hoja || i === hoja - 1)}
                >
                  <div className="cara cara-frente">
                    {(cerca || i === 0) && <Pagina pagina={frente} cuento={cuento} leyendo={narrando} alPasar={i === hoja && frente.tipo === 'pagina' && hoja <= 2} onRepetir={() => ir(0)} onOtro={onAbrirOtro} otro={otro} />}
                  </div>
                  <div className="cara cara-reverso">
                    {cerca && <Pagina pagina={reverso} cuento={cuento} leyendo={narrando} onRepetir={() => ir(0)} onOtro={onAbrirOtro} otro={otro} />}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 px-4 pt-3 pb-5 sm:pb-7">
        <button type="button" onClick={anterior} disabled={hoja === 0} className="lector-boton" aria-label="Página anterior"><ChevronLeft className="size-6" /></button>
        <div className="w-44 text-center sm:w-56">
          <p className="text-sm font-bold text-indigo-100" aria-live="polite">{rotulo}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-200 to-amber-400 transition-[width] duration-700" style={{ width: `${(hoja / ultima) * 100}%` }} />
          </div>
        </div>
        <button type="button" onClick={siguiente} disabled={hoja === ultima} className="lector-boton" aria-label="Página siguiente"><ChevronRight className="size-6" /></button>
      </div>
    </div>
  )
}
