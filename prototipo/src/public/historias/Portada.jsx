import { PERSONAJES } from './datos'

/** Portada de un cuento. Escala con su contenedor (unidades cqw), sirve igual
 *  para la tarjeta del estante que para la tapa del libro abierto. */
export default function Portada({ cuento }) {
  const p = PERSONAJES[cuento.personaje]
  if (cuento.portada) {
    return (
      <div className="portada" style={{ '--de': cuento.colores.de, '--a': cuento.colores.a, '--acento': cuento.colores.acento }}>
        <img src={cuento.portada} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" draggable="false" />
      </div>
    )
  }
  const { de, a, acento } = cuento.colores
  return (
    <div className="portada" style={{ '--de': de, '--a': a, '--acento': acento }}>
      <div className="portada-cielo" aria-hidden>
        <span className="portada-luna" />
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="portada-estrella" style={{ left: `${(i * 61) % 92 + 4}%`, top: `${(i * 23) % 46 + 4}%`, animationDelay: `${(i % 5) * 0.6}s` }} />
        ))}
        <span className="portada-colina portada-colina-1" />
        <span className="portada-colina portada-colina-2" />
      </div>
      <p className="portada-sello">Cuentos para dormir</p>
      <h3 className="portada-titulo">{cuento.titulo}</h3>
      {p && <img src={p.imagen} alt="" className="portada-personaje" loading="lazy" draggable="false" />}
      <p className="portada-marca">Animayuks</p>
    </div>
  )
}
