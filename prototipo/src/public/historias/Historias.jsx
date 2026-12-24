import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BookOpen, Clapperboard, Clock, Headphones, Heart, MoonStar, Sparkles } from 'lucide-react'
import { EDADES, PERSONAJES } from './datos'
import { cuentoDeLaNoche, registrarLectura, useCuentos } from './apiHistorias'
import Portada from './Portada'
import Lector from './Lector'
import LectorAnimado from './LectorAnimado'
import './historias.css'

const reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Estrellas fijas (mismo cielo en cada visita)
const ESTRELLAS = Array.from({ length: 110 }, (_, i) => {
  const r = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
  return { x: r(1) * 100, y: r(2) * 78, s: 1 + r(3) * 2.2, t: 2 + r(4) * 4, d: r(5) * 5, capa: i % 3 }
})

function useGuardado(clave, inicial) {
  const [valor, setValor] = useState(() => {
    try { return JSON.parse(localStorage.getItem(clave)) ?? inicial } catch { return inicial }
  })
  useEffect(() => { localStorage.setItem(clave, JSON.stringify(valor)) }, [clave, valor])
  return [valor, setValor]
}

/** Mueve las capas del cielo con el puntero y el desplazamiento (variables CSS) */
function useParallax(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el || reducirMovimiento()) return undefined
    let x = 0, y = 0, cx = 0, cy = 0, raf = 0
    const mover = (e) => {
      x = (e.clientX / window.innerWidth) * 2 - 1
      y = (e.clientY / window.innerHeight) * 2 - 1
    }
    const ciclo = () => {
      cx += (x - cx) * 0.06
      cy += (y - cy) * 0.06
      el.style.setProperty('--mx', cx.toFixed(4))
      el.style.setProperty('--my', cy.toFixed(4))
      el.style.setProperty('--sy', Math.min(window.scrollY, 1200).toFixed(1))
      raf = requestAnimationFrame(ciclo)
    }
    window.addEventListener('pointermove', mover, { passive: true })
    raf = requestAnimationFrame(ciclo)
    return () => { window.removeEventListener('pointermove', mover); cancelAnimationFrame(raf) }
  }, [ref])
}

/** Agrega .visible a los elementos .revela cuando entran en pantalla */
function useRevelar(dep) {
  useEffect(() => {
    const els = document.querySelectorAll('.noche .revela:not(.visible)')
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target) } })
    }, { rootMargin: '0px 0px -10% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [dep])
}

function Cabecera() {
  const [solida, setSolida] = useState(false)
  useEffect(() => {
    const f = () => setSolida(window.scrollY > 40)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  return (
    <header className="noche-cabecera" data-solida={solida}>
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        <Link to="/" aria-label="Animayuks, inicio" className="shrink-0">
          <img src="/landing/logo-320.webp" alt="" className="h-7 w-auto drop-shadow-[0_0_14px_rgba(255,255,255,0.25)] sm:h-10" />
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-0.5 text-sm sm:gap-1 sm:text-base">
          <Link to="/" className="noche-enlace">Inicio</Link>
          <a href="/navidad/" className="noche-enlace">Navidad</a>
          <NavLink to="/historias" end className="noche-enlace">Historias</NavLink>
        </nav>
      </div>
    </header>
  )
}

function Cielo({ hayCuentos, onLeer }) {
  return (
    <section className="cielo" aria-labelledby="titulo-historias">
      <div className="capa cielo-fondo" style={{ '--p': 0, '--v': 0.1 }}><div className="aurora" /></div>
      {[0, 1, 2].map((c) => (
        <div key={c} className="capa" style={{ '--p': 6 + c * 6, '--v': 0.12 + c * 0.06 }} aria-hidden>
          {ESTRELLAS.filter((s) => s.capa === c).map((s, i) => (
            <span key={i} className="estrella" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, '--t': `${s.t}s`, '--d': `${s.d}s` }} />
          ))}
        </div>
      ))}
      <div className="capa" aria-hidden>
        <span className="fugaz" style={{ top: '14%', left: '62%', '--d': '1.5s' }} />
        <span className="fugaz" style={{ top: '30%', left: '88%', '--d': '6s' }} />
      </div>
      <div className="capa" style={{ '--p': 14, '--v': 0.25 }} aria-hidden>
        <img src={PERSONAJES.fango.imagen} alt="" className="asoma" style={{ '--w': 'clamp(54px, 6.5vw, 92px)', top: 'calc(11% - clamp(34px, 4.4vw, 62px))', right: 'calc(9% + clamp(8px, 1.4vw, 22px))', '--d': '1s' }} />
        <div className="luna-grande" />
      </div>
      <div className="capa" style={{ '--p': 22, '--v': 0.18 }} aria-hidden>
        <span className="nube" style={{ top: '24%', width: 180, '--t': '80s', '--o': 0.14 }} />
        <span className="nube" style={{ top: '40%', width: 260, '--t': '110s', '--o': 0.1, animationDelay: '-40s' }} />
        <span className="nube" style={{ top: '12%', width: 140, '--t': '95s', '--o': 0.12, animationDelay: '-70s' }} />
      </div>

      {/* Colinas: cuanto más cerca, más se mueven */}
      <div className="capa" style={{ '--p': 10, '--v': 0.15 }} aria-hidden>
        <svg className="colina" viewBox="0 0 1440 360" preserveAspectRatio="none" style={{ height: '46%' }}>
          <path d="M0 230 C180 170 320 210 470 180 S760 120 900 170 S1220 150 1440 190 V360 H0Z" fill="#2a1f5e" />
          {/* Pirámide a lo lejos, con su templo iluminado */}
          <path d="M1000 178 l44 -12 v-13 l36 -9 v-13 l32 -8 v-15 h44 v15 l32 8 v13 l36 9 v13 l44 12 Z" fill="#3a2d80" />
          <path d="M1142 108 h20 v70 h-20Z" fill="#30246c" />
          <rect x="1144" y="96" width="16" height="12" rx="2" fill="#fcd34d" opacity="0.8" />
          <circle cx="1152" cy="102" r="26" fill="#fcd34d" opacity="0.12" />
        </svg>
      </div>
      <div className="capa" style={{ '--p': 18, '--v': 0.08 }} aria-hidden>
        <img src={PERSONAJES.lolita.imagen} alt="" className="asoma" style={{ '--w': 'clamp(80px, 10vw, 150px)', right: '20%', bottom: '15%', '--d': '2.5s' }} />
        <svg className="colina" viewBox="0 0 1440 360" preserveAspectRatio="none" style={{ height: '36%' }}>
          <path d="M0 210 C220 140 380 200 560 160 S900 220 1080 150 S1340 170 1440 140 V360 H0Z" fill="#1a1442" />
          {/* Ceibas */}
          {[[200, 168, 1], [1250, 146, 0.8], [700, 186, 0.6]].map(([x, y, k]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill="#1a1442">
              <rect x="-6" y="-70" width="12" height="74" />
              <ellipse cx="0" cy="-78" rx="70" ry="20" />
              <ellipse cx="-30" cy="-92" rx="34" ry="16" />
              <ellipse cx="28" cy="-94" rx="38" ry="17" />
            </g>
          ))}
        </svg>
      </div>
      <div className="capa" style={{ '--p': 30, '--v': 0 }} aria-hidden>
        <img src={PERSONAJES.mila.imagen} alt="" className="asoma" style={{ '--w': 'clamp(90px, 11vw, 170px)', left: '9%', bottom: '13%', '--d': '0s' }} />
        <svg className="colina" viewBox="0 0 1440 300" preserveAspectRatio="none" style={{ height: '26%' }}>
          <path d="M0 150 C260 70 520 170 760 120 S1200 60 1440 130 V300 H0Z" fill="#070b24" />
        </svg>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="luciernaga" style={{ left: `${6 + ((i * 37) % 88)}%`, bottom: `${6 + ((i * 13) % 18)}%`, '--t': `${5 + (i % 4)}s`, '--d': `${i * 0.6}s` }} />
        ))}
      </div>

      <div className="cielo-texto mx-auto flex h-full max-w-7xl flex-col justify-center px-5 pb-24 sm:px-8">
        <p className="entra mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-violet-300/25 bg-white/5 px-4 py-2 text-sm font-bold text-violet-100 backdrop-blur" style={{ '--d': '0.1s' }}>
          <MoonStar className="size-4 text-amber-300" aria-hidden /> Nuevo en Animayuks
        </p>
        <h1 id="titulo-historias" className="titulo-noche max-w-4xl">
          <span className="palabra" style={{ '--d': '0.15s' }}>Cuentos</span>{' '}
          <span className="palabra lila" style={{ '--d': '0.35s' }}>para</span>{' '}
          <span className="palabra" style={{ '--d': '0.55s' }}>dormir</span>
        </h1>
        <p className="entra mt-6 max-w-xl text-lg leading-relaxed font-semibold text-indigo-100/90 sm:text-xl" style={{ '--d': '0.8s' }}>
          Historias originales con Fango, Lolita y Mila para leer juntos antes de cerrar los ojos.
        </p>
        <div className="entra mt-9 flex flex-wrap gap-3" style={{ '--d': '1s' }}>
          {hayCuentos && (<>
            <button type="button" className="boton-oro" onClick={onLeer}>
              <BookOpen className="size-5" aria-hidden /> Leer el cuento de esta noche
            </button>
            <a href="#estante" className="boton-vidrio">Ver todos los cuentos</a>
          </>)}
        </div>
      </div>

      <svg className="orilla-nubes" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden>
        <path d="M0 80 C90 40 170 90 260 60 S420 20 520 64 S700 30 800 62 S980 24 1080 60 S1280 30 1440 70 V120 H0Z" fill="#c7d2fe" opacity="0.08" />
        <path d="M0 96 C120 64 210 104 330 82 S520 52 640 86 S860 60 980 88 S1240 62 1440 90 V120 H0Z" fill="#070b24" />
      </svg>
    </section>
  )
}

function Libro3D({ cuento, onAbrir, grande = false }) {
  return (
    <button
      type="button"
      onClick={(e) => onAbrir(cuento, e.currentTarget.querySelector('.libro3d-tapa'))}
      className={`libro3d relative block w-full text-left ${grande ? 'max-w-[340px]' : ''}`}
      style={{ '--de': cuento.colores.de, '--a': cuento.colores.a }}
      aria-label={`Leer “${cuento.titulo}”`}
    >
      {cuento.nuevo && <span className="etiqueta-nuevo">NUEVO</span>}
      <div className="libro3d-cuerpo" style={grande ? { '--grosor': '26px' } : undefined}>
        <div className="libro3d-trasera" />
        <div className="libro3d-lomo" />
        <div className="libro3d-hojas" />
        <div className="libro3d-tapa"><Portada cuento={cuento} /></div>
      </div>
      <span className="libro3d-sombra" aria-hidden />
    </button>
  )
}

function Meta({ cuento, className = '' }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-indigo-200/80 ${className}`}>
      <span>{EDADES.find((e) => e.id === cuento.edad)?.texto}</span>
      <span aria-hidden className="text-indigo-400">•</span>
      <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden /> {cuento.minutos} min</span>
      <span aria-hidden className="text-indigo-400">•</span>
      <span style={{ color: cuento.colores.acento }}>{cuento.valor}</span>
      {cuento.paquete && <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2 py-0.5 text-xs text-indigo-950"><Clapperboard className="size-3" aria-hidden /> Animado</span>}
    </p>
  )
}

function Anuncio({ className = '', texto = 'Espacio publicitario' }) {
  return <aside aria-label="Publicidad" className={`anuncio ${className}`}><span>{texto}</span></aside>
}

const LectorDelCuento = (props) => (props.cuento.paquete ? <LectorAnimado {...props} /> : <Lector {...props} />)

export default function Historias() {
  const raiz = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { slug } = useParams()
  const [valor, setValor] = useState('Todos')
  const [edad, setEdad] = useState('todas')
  const [favoritos, setFavoritos] = useGuardado('historias-favoritos', [])
  const [progreso, setProgreso] = useGuardado('historias-progreso', {})
  const { cuentos, error, reintentar } = useCuentos()
  const lista = cuentos ?? []
  const destacado = useMemo(() => (lista.length ? cuentoDeLaNoche(lista) : null), [cuentos]) // eslint-disable-line react-hooks/exhaustive-deps
  const valores = useMemo(() => ['Todos', ...new Set(lista.map((c) => c.valor))], [cuentos]) // eslint-disable-line react-hooks/exhaustive-deps
  const variasEdades = new Set(lista.map((c) => c.edad)).size > 1
  const abierto = lista.find((c) => c.slug === slug)
  useEffect(() => { if (abierto) registrarLectura(abierto, 'abrir') }, [abierto])

  useParallax(raiz)
  useRevelar(`${valor}${edad}${lista.length}`)

  useEffect(() => {
    const antes = document.documentElement.style.backgroundColor
    document.documentElement.style.backgroundColor = '#070b24'
    document.title = 'Cuentos para dormir · Animayuks'
    return () => { document.documentElement.style.backgroundColor = antes }
  }, [])

  const filtrados = lista.filter((c) => (valor === 'Todos' || c.valor === valor) && (edad === 'todas' || c.edad === edad))
  const enCurso = lista.filter((c) => progreso[c.slug] > 0 && progreso[c.slug] < 100)

  const abrir = (cuento, el, narrar = false) => {
    const r = el?.getBoundingClientRect()
    navigate(`/historias/${cuento.slug}`, { state: { origen: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null, narrar } })
  }
  const cerrar = () => navigate('/historias', { replace: !location.key || location.key === 'default' })
  const alternarFavorito = (s) => setFavoritos((f) => (f.includes(s) ? f.filter((x) => x !== s) : [...f, s]))

  return (
    <div ref={raiz} className="noche">
      <a href="#estante" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-amber-300 focus:px-4 focus:py-2 focus:font-bold focus:text-indigo-950">Ir a los cuentos</a>
      <Cabecera />
      <Cielo hayCuentos={!!destacado} onLeer={() => destacado && abrir(destacado, document.querySelector('#destacado .libro3d-tapa'))} />

      <main className="contenido-noche pb-24">
        {!destacado ? (
          <div id="estante" className="grid min-h-[40vh] place-items-center px-5 text-center" role="status">
            {error ? (
              <div>
                <p className="font-bungee text-xl text-white">No pudimos cargar los cuentos</p>
                <p className="mt-2 font-semibold text-indigo-200/80">Revisa tu internet e intenta de nuevo.</p>
                <button type="button" className="boton-vidrio mt-6" onClick={reintentar}>Intentar de nuevo</button>
              </div>
            ) : cuentos ? (
              <div>
                <p className="font-bungee text-xl text-white">Muy pronto habrá cuentos aquí</p>
                <p className="mt-2 font-semibold text-indigo-200/80">Estamos preparando historias nuevas. Vuelve otra noche.</p>
              </div>
            ) : (
              <p className="flex items-center gap-3 font-bold text-indigo-200/80"><MoonStar className="size-6 animate-pulse text-amber-300" aria-hidden /> Buscando cuentos…</p>
            )}
          </div>
        ) : (<>
        {/* Cuento de esta noche */}
        <section id="destacado" aria-labelledby="t-destacado" className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-6 sm:px-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
          <div className="revela relative mx-auto w-[70%] max-w-[340px] md:w-full">
            <div className="pointer-events-none absolute -inset-10 rounded-full opacity-60 blur-3xl" style={{ background: `radial-gradient(closest-side, ${destacado.colores.a}, transparent)` }} aria-hidden />
            <Libro3D cuento={destacado} onAbrir={abrir} grande />
          </div>
          <div className="revela" style={{ '--d': '0.12s' }}>
            <p className="inline-flex items-center gap-2 text-sm font-extrabold tracking-[0.18em] text-amber-300 uppercase">
              <Sparkles className="size-4" aria-hidden /> El cuento de esta noche
            </p>
            <h2 id="t-destacado" className="mt-3 font-bungee text-3xl leading-tight text-white sm:text-5xl">{destacado.titulo}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed font-semibold text-indigo-100/85">{destacado.resumen}</p>
            <Meta cuento={destacado} className="mt-5" />
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" className="boton-oro" onClick={(e) => abrir(destacado, document.querySelector('#destacado .libro3d-tapa'))}>
                <BookOpen className="size-5" aria-hidden /> Leer ahora
              </button>
              <button type="button" className="boton-vidrio" onClick={() => abrir(destacado, document.querySelector('#destacado .libro3d-tapa'), true)}>
                <Headphones className="size-5" aria-hidden /> Escucharlo
              </button>
            </div>
          </div>
        </section>

        <div className="mx-auto mt-20 max-w-6xl px-5 sm:px-8">
          <Anuncio className="revela mx-auto h-[100px] w-full max-w-[728px]" />
        </div>

        {/* Seguir leyendo */}
        {enCurso.length > 0 && (
          <section aria-labelledby="t-seguir" className="mx-auto mt-20 max-w-6xl px-5 sm:px-8">
            <h2 id="t-seguir" className="revela font-bungee text-2xl text-white">Seguir leyendo</h2>
            <ul className="mt-6 flex gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]">
              {enCurso.map((c, i) => (
                <li key={c.slug} className="revela shrink-0" style={{ '--d': `${i * 0.08}s` }}>
                  <button type="button" onClick={(e) => abrir(c, e.currentTarget.querySelector('.mini'))} className="flex w-72 items-center gap-4 rounded-2xl border border-violet-300/15 bg-white/[0.04] p-3 text-left transition-colors hover:bg-white/[0.08]">
                    <span className="mini relative block aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-lg"><Portada cuento={c} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-white">{c.titulo}</span>
                      <span className="mt-2 block h-2 overflow-hidden rounded-full bg-white/10">
                        <span className="block h-full rounded-full bg-amber-300" style={{ width: `${progreso[c.slug]}%` }} />
                      </span>
                      <span className="mt-1 block text-xs font-bold text-indigo-200/70">{progreso[c.slug]}% leído</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Estante */}
        <section id="estante" aria-labelledby="t-estante" className="mx-auto mt-20 max-w-6xl scroll-mt-24 px-5 sm:px-8">
          <div className="revela flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="t-estante" className="font-bungee text-3xl text-white sm:text-4xl">Todos los cuentos</h2>
              <p className="mt-2 font-semibold text-indigo-200/80">Elige uno, ponte cómodo y apaga la luz.</p>
            </div>
            <p className="text-sm font-bold text-indigo-300/80" aria-live="polite">{filtrados.length} {filtrados.length === 1 ? 'cuento' : 'cuentos'}</p>
          </div>

          {/* Los filtros aparecen cuando hay algo que filtrar ("Todos" más dos valores, o varias edades) */}
          <div className="revela mt-7 space-y-3 empty:hidden" style={{ '--d': '0.1s' }}>
            {valores.length > 2 && <div role="group" aria-label="Filtrar por lo que enseña" className="flex flex-wrap gap-2">
              {valores.map((v) => (
                <button key={v} type="button" className="chip" aria-pressed={valor === v} onClick={() => setValor(v)}>{v}</button>
              ))}
            </div>}
            {variasEdades && <div role="group" aria-label="Filtrar por edad" className="flex flex-wrap gap-2">
              {EDADES.map((e) => (
                <button key={e.id} type="button" className="chip text-sm" aria-pressed={edad === e.id} onClick={() => setEdad(e.id)}>{e.texto}</button>
              ))}
            </div>}
          </div>

          {filtrados.length === 0 ? (
            <div className="mt-14 rounded-3xl border border-violet-300/15 bg-white/[0.03] p-10 text-center">
              <p className="font-bungee text-xl text-white">Ningún cuento por aquí… todavía</p>
              <p className="mt-2 font-semibold text-indigo-200/80">Prueba con otra edad u otro valor.</p>
              <button type="button" className="boton-vidrio mt-6" onClick={() => { setValor('Todos'); setEdad('todas') }}>Ver todos</button>
            </div>
          ) : (
            <ul key={`${valor}-${edad}`} className="mt-12 grid grid-cols-2 gap-x-6 gap-y-14 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10">
              {filtrados.map((c, i) => (
                <li key={c.slug} className="tarjeta-entra" style={{ '--d': `${i * 0.07}s` }}>
                  <Libro3D cuento={c} onAbrir={abrir} />
                  <div className="mt-6 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold leading-snug text-white sm:text-lg">{c.titulo}</h3>
                      <Meta cuento={c} className="mt-1.5 !text-xs sm:!text-sm" />
                    </div>
                    <button
                      type="button"
                      onClick={() => alternarFavorito(c.slug)}
                      aria-pressed={favoritos.includes(c.slug)}
                      aria-label={favoritos.includes(c.slug) ? `Quitar “${c.titulo}” de favoritos` : `Guardar “${c.titulo}” en favoritos`}
                      className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-indigo-300 transition-transform hover:scale-110 hover:text-pink-300"
                    >
                      <Heart className={`size-5 transition-all ${favoritos.includes(c.slug) ? 'scale-110 fill-pink-400 text-pink-400' : ''}`} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="mx-auto mt-24 max-w-6xl px-5 sm:px-8">
          <Anuncio className="revela mx-auto h-[250px] w-full max-w-[300px] md:h-[100px] md:max-w-[728px]" />
        </div>
        </>)}
      </main>

      <footer className="relative border-t border-violet-300/10 bg-[#050818] px-5 py-12 text-center text-sm font-semibold text-indigo-200/70">
        <MoonStar className="mx-auto size-7 text-amber-300" aria-hidden />
        <p className="mt-3 font-bungee text-lg text-white">Dulces sueños</p>
        <nav aria-label="Información" className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2">
          <Link to="/paginas/aviso-de-privacidad" className="hover:text-white">Aviso de privacidad</Link>
          <Link to="/paginas/terminos" className="hover:text-white">Términos y condiciones</Link>
        </nav>
        <p className="mt-5 text-indigo-300/50">© {new Date().getFullYear()} Animayuks</p>
      </footer>

      {abierto && (
        <LectorDelCuento
          key={abierto.slug}
          cuento={abierto}
          cuentos={lista}
          onTerminar={() => registrarLectura(abierto, 'terminar')}
          origen={location.state?.origen}
          narrarAlAbrir={location.state?.narrar}
          onCerrar={cerrar}
          onProgreso={(p) => setProgreso((x) => ({ ...x, [abierto.slug]: p }))}
          onAbrirOtro={(c) => navigate(`/historias/${c.slug}`, { replace: true })}
        />
      )}
    </div>
  )
}
