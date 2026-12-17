// Cuentos de ejemplo para mostrar el diseño. Más adelante vendrán de la base de
// datos: el admin sube el PDF y cada página se guarda como imagen en Cloudflare R2.
// Aquí cada página se dibuja con una escena (ver Escena.jsx) y su texto.

export const PERSONAJES = {
  fango: { nombre: 'Fango', especie: 'flamenco', imagen: '/historias/fango.webp' },
  lolita: { nombre: 'Lolita', especie: 'tortuga', imagen: '/historias/lolita.webp' },
  mila: { nombre: 'Mila', especie: 'jaguar', imagen: '/historias/mila.webp' },
}

export const EDADES = [
  { id: 'todas', texto: 'Todas las edades' },
  { id: '2-4', texto: '2 a 4 años' },
  { id: '4-6', texto: '4 a 6 años' },
  { id: '6-8', texto: '6 a 8 años' },
]

export const CUENTOS = [
  {
    slug: 'lolita-y-la-luna-del-cenote',
    titulo: 'Lolita y la luna del cenote',
    personaje: 'lolita',
    edad: '2-4',
    valor: 'Curiosidad',
    minutos: 5,
    nuevo: true,
    resumen: 'Una noche, Lolita ve la luna dentro del cenote y cree que se cayó del cielo. ¿Podrá devolverla a su lugar?',
    colores: { de: '#1e3a8a', a: '#0ea5e9', acento: '#7dd3fc' },
    paginas: [
      { escena: 'cenote', texto: 'En la orilla de un cenote muy, muy azul vivía Lolita, una tortuga que siempre preguntaba “¿por qué?”.' },
      { escena: 'luna', texto: 'Una noche miró hacia abajo y se llevó un susto: ¡la luna estaba dentro del agua!' },
      { escena: 'cenote', texto: '—¡Pobre luna! —dijo Lolita—. Se cayó del cielo y no sabe nadar.' },
      { escena: 'selva', texto: 'Corrió (bueno, caminó muy despacito) a buscar a sus amigos Fango y Mila.' },
      { escena: 'cielo', texto: 'Fango levantó el pico y señaló hacia arriba: la luna seguía allá, redonda y brillante.' },
      { escena: 'cenote', texto: 'Lolita tocó el agua y la luna del cenote bailó en mil pedacitos de luz. ¡Era su reflejo!' },
      { escena: 'luna', texto: 'Desde entonces, cada noche Lolita saluda dos veces: a la luna del cielo y a la luna del cenote.' },
    ],
  },
  {
    slug: 'fango-no-puede-dormir',
    titulo: 'Fango no puede dormir',
    personaje: 'fango',
    edad: '2-4',
    valor: 'Calma',
    minutos: 4,
    resumen: 'Fango se para en una pata, luego en la otra… y el sueño no llega. Las luciérnagas tienen una idea.',
    colores: { de: '#831843', a: '#f472b6', acento: '#fbcfe8' },
    paginas: [
      { escena: 'mar', texto: 'Todos los flamencos de la laguna dormían parados en una pata. Todos, menos Fango.' },
      { escena: 'mar', texto: 'Probó con la pata izquierda. Probó con la derecha. Probó con las dos… ¡y se cayó al agua!' },
      { escena: 'selva', texto: 'Entonces llegaron tres luciérnagas con sus lucecitas encendidas.' },
      { escena: 'cielo', texto: '—Respira como nosotras —le dijeron—. Brillamos al tomar aire… y nos apagamos al soltarlo.' },
      { escena: 'mar', texto: 'Fango tomó aire despacito, uno, dos, tres. Lo soltó despacito, tres, dos, uno.' },
      { escena: 'luna', texto: 'Y con la última lucecita apagándose, Fango por fin cerró los ojos. Buenas noches, Fango.' },
    ],
  },
  {
    slug: 'mila-y-los-ruidos-de-la-noche',
    titulo: 'Mila y los ruidos de la noche',
    personaje: 'mila',
    edad: '4-6',
    valor: 'Valentía',
    minutos: 6,
    nuevo: true,
    resumen: 'La selva de noche suena distinta y a Mila le da un poco de miedo. Hasta que descubre quién hace cada ruido.',
    colores: { de: '#7c2d12', a: '#f59e0b', acento: '#fde68a' },
    paginas: [
      { escena: 'selva', texto: 'Mila es una jaguar valiente… de día. Pero cuando se esconde el sol, la selva hace ruidos raros.' },
      { escena: 'selva', texto: '“¡Uuuh, uuuh!”, sonó arriba de un árbol. Mila se tapó los ojos con las patas.' },
      { escena: 'luna', texto: 'Con una sola patita destapó un ojo. Era un búho, que le guiñaba el suyo.' },
      { escena: 'selva', texto: '“¡Cri, cri, cri!”, cantó algo entre las hojas. Eran grillos ensayando su concierto.' },
      { escena: 'cenote', texto: '“¡Croac!”, dijo el cenote. Una rana pequeñita la saludaba desde una piedra.' },
      { escena: 'cielo', texto: 'Mila entendió que la noche no está vacía: está llena de amigos que despiertan cuando ella duerme.' },
      { escena: 'luna', texto: 'Ahora, cuando escucha la selva, Mila sonríe y dice bajito: “Buenas noches a todos”.' },
    ],
  },
  {
    slug: 'la-estrella-que-llego-tarde',
    titulo: 'La estrella que llegó tarde',
    personaje: 'lolita',
    edad: '4-6',
    valor: 'Amistad',
    minutos: 7,
    resumen: 'Una estrellita se quedó dormida y ya no encuentra su lugar en el cielo. Lolita y Fango la ayudan a volver.',
    colores: { de: '#312e81', a: '#8b5cf6', acento: '#ddd6fe' },
    paginas: [
      { escena: 'cielo', texto: 'Cada noche las estrellas se acomodan en el cielo como en una fila. Pero una se quedó dormida.' },
      { escena: 'pueblo', texto: 'Cuando despertó, cayó en un tejado del pueblo, brillando muy bajito y muy triste.' },
      { escena: 'pueblo', texto: 'Lolita la encontró. —¿Estás perdida? —le preguntó—. Yo también me pierdo a veces.' },
      { escena: 'mar', texto: 'Fango ofreció su espalda: —Súbanse, yo vuelo alto. No muy rápido, pero sí alto.' },
      { escena: 'cielo', texto: 'Volaron entre nubes, contando estrellas para encontrar el hueco que faltaba.' },
      { escena: 'luna', texto: 'La luna les guiñó un ojo y señaló un lugarcito vacío, justo a su lado.' },
      { escena: 'cielo', texto: 'La estrellita volvió a su lugar y brilló más que nunca, para que sus amigos la vieran desde abajo.' },
    ],
  },
  {
    slug: 'el-concierto-de-los-grillos',
    titulo: 'El concierto de los grillos',
    personaje: 'mila',
    edad: '6-8',
    valor: 'Paciencia',
    minutos: 6,
    resumen: 'Mila quiere tocar en el gran concierto nocturno, pero primero tiene que aprender a escuchar.',
    colores: { de: '#14532d', a: '#22c55e', acento: '#bbf7d0' },
    paginas: [
      { escena: 'selva', texto: 'Cada luna llena, los grillos de la selva dan un gran concierto. Este año, Mila quería participar.' },
      { escena: 'selva', texto: '—¡Yo puedo rugir muy fuerte! —dijo. Y rugió tan fuerte que todos los grillos se callaron.' },
      { escena: 'luna', texto: 'El grillo director sonrió: —La música no es solo sonar fuerte. También es saber esperar.' },
      { escena: 'cenote', texto: 'Mila practicó en silencio, escuchando el agua, el viento y las hojas.' },
      { escena: 'cielo', texto: 'La noche del concierto esperó su turno… y al final hizo un ronroneo suave, como un tambor.' },
      { escena: 'luna', texto: 'Todos aplaudieron. Esa noche Mila aprendió que esperar también es parte de la canción.' },
    ],
  },
  {
    slug: 'el-sombrero-de-fango',
    titulo: 'El sombrero de Fango',
    personaje: 'fango',
    edad: '6-8',
    valor: 'Compartir',
    minutos: 5,
    resumen: 'Fango encuentra un sombrero enorme en la vaquería del pueblo. ¿Será solo para él?',
    colores: { de: '#9a3412', a: '#fb7185', acento: '#fecdd3' },
    paginas: [
      { escena: 'pueblo', texto: 'Después de la vaquería del pueblo, Fango encontró un sombrero gigante olvidado en la plaza.' },
      { escena: 'pueblo', texto: '—¡Es mío! —dijo, y se lo puso. Le tapaba todo, hasta el pico.' },
      { escena: 'mar', texto: 'Empezó a llover. Lolita y Mila corrían buscando dónde taparse.' },
      { escena: 'pueblo', texto: 'Fango miró su sombrero enorme… y lo levantó como si fuera un paraguas.' },
      { escena: 'cielo', texto: 'Los tres cupieron debajo, riendo mientras las gotas hacían música en el ala del sombrero.' },
      { escena: 'luna', texto: 'Fango descubrió que su sombrero era mucho mejor cuando había amigos debajo.' },
    ],
  },
]

export const VALORES = ['Todos', ...new Set(CUENTOS.map((c) => c.valor))]

/** Cuento destacado de la noche: cambia cada día, igual para todos */
export function cuentoDeLaNoche() {
  const dia = Math.floor(Date.now() / 86_400_000)
  return CUENTOS[dia % CUENTOS.length]
}
