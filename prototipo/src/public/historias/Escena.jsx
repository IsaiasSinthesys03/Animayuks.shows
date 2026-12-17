import { useId } from 'react'
import { PERSONAJES } from './datos'

// Ilustraciones de ejemplo dibujadas con SVG: sustituyen a las páginas del PDF
// mientras no hay cuentos reales. Todas son de noche y en capas (cielo, fondo,
// personaje, frente) para que se sientan como un libro ilustrado.

const ESTRELLAS = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 73) % 300,
  y: (i * 37) % 110,
  r: 0.6 + ((i * 7) % 5) * 0.25,
  d: (i % 6) * 0.5,
}))

function Estrellas() {
  return ESTRELLAS.map((s, i) => (
    <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" className="esc-titila" style={{ animationDelay: `${s.d}s` }} />
  ))
}

function Luna({ x = 230, y = 48, r = 22, id }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r * 2.4} fill={`url(#${id}-halo)`} />
      <circle cx={x} cy={y} r={r} fill="#fef3c7" />
      <circle cx={x - r * 0.35} cy={y - r * 0.2} r={r * 0.18} fill="#fde68a" />
      <circle cx={x + r * 0.3} cy={y + r * 0.35} r={r * 0.12} fill="#fde68a" />
    </g>
  )
}

function Nube({ x, y, s = 1, o = 0.5 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o} className="esc-nube">
      <ellipse cx="0" cy="0" rx="26" ry="9" fill="#c7d2fe" />
      <ellipse cx="-10" cy="-6" rx="12" ry="9" fill="#c7d2fe" />
      <ellipse cx="9" cy="-8" rx="14" ry="11" fill="#c7d2fe" />
    </g>
  )
}

function Luciernagas({ n = 7 }) {
  return Array.from({ length: n }, (_, i) => (
    <circle key={i} cx={30 + ((i * 47) % 240)} cy={120 + ((i * 29) % 70)} r="1.8" fill="#fde047" className="esc-luciernaga" style={{ animationDelay: `${i * 0.7}s` }} />
  ))
}

const FONDOS = {
  cenote: ({ id }) => (
    <>
      <path d="M0 120 Q40 95 90 112 T190 104 T300 116 V220 H0Z" fill="#1e1b4b" />
      <ellipse cx="150" cy="175" rx="120" ry="34" fill="#0c4a6e" />
      <ellipse cx="150" cy="175" rx="104" ry="26" fill={`url(#${id}-agua)`} />
      <ellipse cx="190" cy="172" rx="13" ry="5" fill="#fef3c7" opacity="0.8" className="esc-reflejo" />
      <ellipse cx="150" cy="178" rx="60" ry="10" fill="none" stroke="#7dd3fc" strokeOpacity="0.35" className="esc-onda" />
      <path d="M20 0 C24 40 14 70 22 110 M40 0 C38 30 46 50 40 80 M270 0 C266 50 278 80 268 120" stroke="#166534" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="22" cy="110" r="4" fill="#22c55e" /><circle cx="268" cy="120" r="4" fill="#22c55e" />
    </>
  ),
  selva: () => (
    <>
      <path d="M0 140 Q30 90 60 130 Q80 70 120 125 Q150 80 180 128 Q215 75 245 130 Q270 95 300 135 V220 H0Z" fill="#14532d" opacity="0.7" />
      <path d="M0 165 Q40 125 75 160 Q110 120 150 162 Q190 118 230 160 Q265 128 300 158 V220 H0Z" fill="#052e16" />
      <path d="M232 160 l14 -30 l14 30 Z M226 160 h40 v4 h-40z" fill="#064e3b" />
      <Luciernagas />
    </>
  ),
  mar: ({ id }) => (
    <>
      <rect x="0" y="130" width="300" height="90" fill={`url(#${id}-agua)`} />
      <path d="M0 140 Q25 134 50 140 T100 140 T150 140 T200 140 T250 140 T300 140" stroke="#bae6fd" strokeOpacity="0.4" fill="none" className="esc-ola" />
      <path d="M0 162 Q25 156 50 162 T100 162 T150 162 T200 162 T250 162 T300 162" stroke="#bae6fd" strokeOpacity="0.25" fill="none" className="esc-ola esc-ola-2" />
      <rect x="200" y="140" width="34" height="3" rx="1.5" fill="#fef3c7" opacity="0.7" className="esc-reflejo" />
      <path d="M0 200 Q60 186 120 198 T300 192 V220 H0Z" fill="#1e1b4b" />
    </>
  ),
  pueblo: () => (
    <>
      <path d="M0 150 H300 V220 H0Z" fill="#1e1b4b" />
      {[0, 70, 140, 210].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 2 ? 98 : 108})`}>
          <rect width="64" height="60" fill={['#be185d', '#0369a1', '#a16207', '#7e22ce'][i]} opacity="0.85" />
          <path d="M10 60 V36 a10 10 0 0 1 20 0 V60 M38 60 V36 a10 10 0 0 1 20 0 V60" fill="#0f172a" opacity="0.6" />
          <rect x="14" y="10" width="10" height="12" rx="2" fill="#fde68a" className="esc-ventana" style={{ animationDelay: `${i * 1.3}s` }} />
          <rect x="40" y="10" width="10" height="12" rx="2" fill="#fde68a" opacity="0.5" />
          <rect x="-2" y="-4" width="68" height="5" fill="#0f172a" opacity="0.5" />
        </g>
      ))}
      <path d="M0 178 H300" stroke="#312e81" strokeWidth="2" />
    </>
  ),
  cielo: () => (
    <>
      <Nube x={60} y={150} s={1.4} o={0.35} />
      <Nube x={240} y={165} s={1.8} o={0.3} />
      <Nube x={150} y={196} s={2.4} o={0.45} />
      <path d="M40 40 l60 25" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" className="esc-fugaz" />
    </>
  ),
  luna: ({ id }) => (
    <>
      <circle cx="150" cy="96" r="80" fill={`url(#${id}-halo)`} />
      <circle cx="150" cy="96" r="44" fill="#fef3c7" />
      <circle cx="134" cy="84" r="7" fill="#fde68a" /><circle cx="166" cy="110" r="5" fill="#fde68a" /><circle cx="160" cy="78" r="3" fill="#fde68a" />
      <path d="M0 190 Q75 168 150 186 T300 180 V220 H0Z" fill="#1e1b4b" />
    </>
  ),
}

// Dónde va el personaje en cada escena
const POSE = {
  cenote: { x: 40, y: 100, w: 78 },
  selva: { x: 110, y: 96, w: 84 },
  mar: { x: 30, y: 104, w: 76 },
  pueblo: { x: 118, y: 128, w: 64 },
  cielo: { x: 112, y: 108, w: 78 },
  luna: { x: 24, y: 126, w: 66 },
}

export default function Escena({ escena = 'luna', personaje, colores }) {
  const id = useId().replace(/:/g, '')
  const Fondo = FONDOS[escena] ?? FONDOS.luna
  const pose = POSE[escena] ?? POSE.luna
  const p = PERSONAJES[personaje]

  return (
    <svg viewBox="0 0 300 220" preserveAspectRatio="xMidYMid slice" className="block size-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}-cielo`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1033" />
          <stop offset="0.7" stopColor={colores?.de ?? '#312e81'} />
          <stop offset="1" stopColor={colores?.a ?? '#6366f1'} stopOpacity="0.6" />
        </linearGradient>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0" stopColor="#fef3c7" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fef3c7" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-agua`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0369a1" />
          <stop offset="1" stopColor="#082f49" />
        </linearGradient>
      </defs>
      <rect width="300" height="220" fill={`url(#${id}-cielo)`} />
      <Estrellas />
      {escena !== 'luna' && <Luna id={id} />}
      <Fondo id={id} />
      {p && <image href={p.imagen} x={pose.x} y={pose.y} width={pose.w} height={pose.w} className="esc-personaje" preserveAspectRatio="xMidYMax meet" />}
    </svg>
  )
}
