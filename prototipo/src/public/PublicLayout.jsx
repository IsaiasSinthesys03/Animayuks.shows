import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu, MessageCircle, X } from 'lucide-react'
import { enlaceWhatsapp, useConfiguracion } from '../lib/consultas'

const enlaces = [
  { to: '/', texto: 'Inicio' },
  { to: '/navidad/', texto: 'Navidad', externo: true },
  { to: '/historias', texto: 'Historias' },
]

export function Logo({ claro = false }) {
  const { data: cfg } = useConfiguracion()
  return (
    <Link to="/" aria-label={`${cfg?.nombre_negocio ?? 'Animayuks'}, inicio`} className="shrink-0">
      <img src="/landing/logo-320.webp" srcSet="/landing/logo-320.webp 320w, /landing/logo-640.webp 640w" sizes="200px" alt="" className={`${claro ? 'h-12' : 'h-8 sm:h-10'} w-auto`} />
    </Link>
  )
}

export default function PublicLayout() {
  const { data: cfg } = useConfiguracion()
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()

  const whatsapp = enlaceWhatsapp(cfg)

  useEffect(() => {
    setMenu(false)
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col font-quicksand">
      <header className="sticky top-0 z-30 border-b border-linea/70 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            {enlaces.map((e) =>
              e.externo ? (
                <a key={e.to} href={e.to} className="rounded-full px-4 py-2 text-[15px] font-medium text-tinta transition-colors hover:bg-butaca">{e.texto}</a>
              ) : (
                <NavLink
                  key={e.to}
                  to={e.to}
                  end
                  className={({ isActive }) =>
                    `rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${isActive ? 'bg-agua-soft text-selva-900' : 'text-tinta hover:bg-butaca'}`
                  }
                >
                  {e.texto}
                </NavLink>
              ),
            )}
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <button className="inline-flex size-10 items-center justify-center rounded-full hover:bg-butaca md:hidden" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Menú">
              {menu ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {menu && (
          <nav className="entra border-t border-linea px-4 pt-2 pb-4 md:hidden" aria-label="Menú móvil">
            {enlaces.map((e) =>
              e.externo ? (
                <a key={e.to} href={e.to} className="block rounded-xl px-3 py-3 text-base font-medium hover:bg-butaca">{e.texto}</a>
              ) : (
                <NavLink key={e.to} to={e.to} end className="block rounded-xl px-3 py-3 text-base font-medium hover:bg-butaca">
                  {e.texto}
                </NavLink>
              ),
            )}
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-selva-700 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo claro />
            <p className="mt-3 max-w-xs text-sm leading-relaxed">
              Shows en vivo para fiestas y eventos.
            </p>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-white">Contacto</p>
            {cfg?.correo_contacto && <p className="mt-2">{cfg.correo_contacto}</p>}
            {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-1 block hover:text-white">WhatsApp</a>}
          </div>
          <div className="flex flex-col gap-1.5 text-sm">
            <p className="font-semibold text-white">Información</p>
            <Link to="/paginas/politica-de-cancelacion" className="hover:text-white">Política de cancelación</Link>
            <Link to="/paginas/aviso-de-privacidad" className="hover:text-white">Aviso de privacidad</Link>
            <Link to="/paginas/terminos" className="hover:text-white">Términos y condiciones</Link>
          </div>
        </div>
      </footer>

      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          className="fixed right-4 bottom-4 z-20 inline-flex size-14 items-center justify-center rounded-full bg-agua text-tinta ring-2 ring-white shadow-[0_10px_24px_-6px_rgba(15,123,108,0.55)] hover:bg-[#0b6458] sm:right-6 sm:bottom-6"
          aria-label="Escríbenos por WhatsApp"
        >
          <MessageCircle className="size-6" />
        </a>
      )}
    </div>
  )
}
