import { isPast, seededRandom, toISODate } from '../lib/format'

export type Rating = 'L' | '10' | '12' | '14' | '16' | '18'
export type Motif = 'orb' | 'rails' | 'waves' | 'orbit' | 'eclipse' | 'gears'
export type Format = 'Legendado' | 'Dublado'
export type Palette = [string, string, string]

export interface CinemaUnit {
  id: string
  name: string
  city: string
  address: string
  hours: string
}

export interface RoomUnit {
  id: string
  cinemaId: string
  number: number
  name: string
  technology: 'Laser 4K' | 'IMAX Laser' | 'Sala VIP Dolby Atmos'
  rows: number
  cols: number
  priceMultiplier: number
}

export interface PricingConfig {
  inteira: number
  meia: number
  vipSurcharge: number
  imaxSurcharge: number
  lockTtlSeconds: number
}

export interface Film {
  id: string
  title: string
  tagline?: string
  overview: string
  genres: string[]
  duration?: number
  rating?: Rating
  year?: number
  director?: string
  cast: string[]
  poster?: string
  backdrop?: string
  backdropHd?: string
  screen?: string
  logo?: string
  trailer?: string
  score?: number
  voteCount?: number
  releaseDate?: string
  palette: Palette
  motif?: Motif
  times?: string[]
  featured?: boolean
  isCustom?: boolean
}

export interface Session {
  id: string
  filmId: string
  cinemaId: string
  cinemaName: string
  date: string
  time: string
  room: number
  roomName: string
  technology: string
  format: Format
  inteiraPrice: number
  meiaPrice: number
}

export const CINEMA = {
  name: 'CineTeste',
  tagline: 'Projeção laser, som imersivo e escolha de poltrona em 3D.',
  address: 'Av. Paulista, 1578 — São Paulo, SP',
}

export const DEFAULT_CINEMAS: CinemaUnit[] = [
  {
    id: 'ct-paulista',
    name: 'CineTeste Paulista',
    city: 'São Paulo · SP',
    address: 'Av. Paulista, 1578 — Bela Vista, São Paulo',
    hours: 'Todos os dias, das 11h às 00h30',
  },
  {
    id: 'ct-barra',
    name: 'CineTeste Barra Ocean',
    city: 'Rio de Janeiro · RJ',
    address: 'Av. das Américas, 4666 — Barra da Tijuca, Rio de Janeiro',
    hours: 'Todos os dias, das 12h às 00h30',
  },
  {
    id: 'ct-jardins',
    name: 'CineTeste Jardins VIP',
    city: 'São Paulo · SP',
    address: 'Rua Oscar Freire, 920 — Jardins, São Paulo',
    hours: 'Todos os dias, das 13h às 01h00',
  },
]

export const DEFAULT_ROOMS: RoomUnit[] = [
  { id: 'room-p1', cinemaId: 'ct-paulista', number: 1, name: 'Sala 1 · Laser 4K', technology: 'Laser 4K', rows: 10, cols: 12, priceMultiplier: 1.0 },
  { id: 'room-p2', cinemaId: 'ct-paulista', number: 2, name: 'Sala 2 · IMAX Laser', technology: 'IMAX Laser', rows: 10, cols: 12, priceMultiplier: 1.25 },
  { id: 'room-p3', cinemaId: 'ct-paulista', number: 3, name: 'Sala 3 · VIP Atmos', technology: 'Sala VIP Dolby Atmos', rows: 10, cols: 12, priceMultiplier: 1.4 },
  { id: 'room-b1', cinemaId: 'ct-barra', number: 1, name: 'Sala 1 · Laser 4K', technology: 'Laser 4K', rows: 10, cols: 12, priceMultiplier: 1.0 },
  { id: 'room-b2', cinemaId: 'ct-barra', number: 2, name: 'Sala 2 · IMAX Laser', technology: 'IMAX Laser', rows: 10, cols: 12, priceMultiplier: 1.25 },
  { id: 'room-j1', cinemaId: 'ct-jardins', number: 1, name: 'Sala 1 · VIP Atmos', technology: 'Sala VIP Dolby Atmos', rows: 10, cols: 12, priceMultiplier: 1.4 },
  { id: 'room-j2', cinemaId: 'ct-jardins', number: 2, name: 'Sala 2 · Laser 4K', technology: 'Laser 4K', rows: 10, cols: 12, priceMultiplier: 1.0 },
]

export const DEFAULT_PRICING: PricingConfig = {
  inteira: 48,
  meia: 24,
  vipSurcharge: 18,
  imaxSurcharge: 12,
  lockTtlSeconds: 600,
}

export const PALETTES: Palette[] = [
  ['#030b1e', '#1d4ed8', '#38bdf8'],
  ['#051029', '#2563eb', '#93c5fd'],
  ['#031826', '#0284c7', '#7dd3fc'],
  ['#0a0b26', '#4f46e5', '#60a5fa'],
  ['#040814', '#1e40af', '#00e5ff'],
  ['#061329', '#0369a1', '#bae6fd'],
]

export const paletteFor = (id: string) => PALETTES[Math.floor(seededRandom(id)() * PALETTES.length)]

export const LOCAL_FILMS: Film[] = [
  {
    id: 'horizonte-de-vidro',
    title: 'Horizonte de Vidro',
    tagline: 'Do outro lado do céu, alguém está olhando de volta.',
    genres: ['Ficção científica', 'Suspense'],
    duration: 138,
    rating: '14',
    year: 2026,
    director: 'Marina Albuquerque',
    cast: ['Lia Tavares', 'Caio Venturini', 'Otto Brandão', 'Sofia Nogueira'],
    overview:
      'Quando um observatório no deserto do Atacama capta um reflexo impossível no horizonte atmosférico, uma astrofísica embarca na expedição mais arriscada de sua carreira — e descobre que o céu esconde uma estrutura artificial.',
    score: 8.7,
    voteCount: 1420,
    palette: PALETTES[0],
    motif: 'orb',
    times: ['14:00', '17:10', '20:20', '22:50'],
    featured: true,
  },
  {
    id: 'codigo-abissal',
    title: 'Código Abissal',
    tagline: 'A 11 mil metros de profundidade, o silêncio tem voz.',
    genres: ['Ação', 'Ficção científica'],
    duration: 144,
    rating: '14',
    year: 2026,
    director: 'Henrique Valença',
    cast: ['Gabriel Monteiro', 'Clara Vasconcelos', 'Mateus Ferraz'],
    overview:
      'Uma equipe de engenharia submarina desce à Fossa das Marianas para reparar um cabo intercontinental rompido, mas encontra uma transmissão acústica emitida por algo que não deveria existir.',
    score: 8.4,
    voteCount: 980,
    palette: PALETTES[4],
    motif: 'waves',
    times: ['15:00', '18:15', '21:10', '23:30'],
    featured: true,
  },
  {
    id: 'a-ultima-estacao',
    title: 'A Última Estação',
    tagline: 'Toda viagem deixa marcas que o tempo não apaga.',
    genres: ['Drama'],
    duration: 116,
    rating: '12',
    year: 2026,
    director: 'Teodoro Lins',
    cast: ['Helena Mourão', 'Davi Rocha', 'Beatriz Sampaio'],
    overview:
      'Um maquinista prestes a se aposentar conduz a última viagem noturna de uma ferrovia histórica. Entre uma estação e outra, passageiros ligados ao seu passado voltam a embarcar.',
    score: 8.2,
    voteCount: 745,
    palette: PALETTES[1],
    motif: 'rails',
    times: ['13:30', '16:20', '19:15', '21:50'],
    featured: true,
  },
  {
    id: 'orbita-azul',
    title: 'Órbita Azul',
    tagline: 'Pequena demais para o universo. Corajosa demais para desistir.',
    genres: ['Animação', 'Aventura'],
    duration: 98,
    rating: 'L',
    year: 2026,
    director: 'Estúdio Atlântico',
    cast: ['Nina Prado', 'Gael Fontes', 'Lúcia Barreto'],
    overview:
      'Uma pequena lua gelada, cansada de girar sempre em torno do mesmo gigante gasoso, decide cruzar o cinturão de asteroides para descobrir onde nascem as estrelas cadentes.',
    score: 8.9,
    voteCount: 2110,
    palette: PALETTES[3],
    motif: 'orbit',
    times: ['11:30', '13:45', '16:00', '18:20'],
    featured: true,
  },
  {
    id: 'noite-sem-fim',
    title: 'Eclipse Polar',
    tagline: 'O sol não vai nascer amanhã.',
    genres: ['Terror', 'Suspense'],
    duration: 104,
    rating: '18',
    year: 2026,
    director: 'Rafael Tenório',
    cast: ['Clara Vidal', 'Ícaro Mendes', 'Renato Azevedo'],
    overview:
      'Numa estação científica isolada no extremo sul, um eclipse anômalo mergulha a base em escuridão total por 72 horas. No segundo dia, as comunicações caem e algo começa a bater nas comportas.',
    score: 7.9,
    voteCount: 630,
    palette: PALETTES[2],
    motif: 'eclipse',
    times: ['19:50', '22:10', '23:55'],
    featured: true,
  },
  {
    id: 'os-relojoeiros',
    title: 'Os Relojoeiros de Praga',
    tagline: 'Eles consertam o tempo. Alguém quer quebrá-lo.',
    genres: ['Aventura', 'Mistério'],
    duration: 128,
    rating: '10',
    year: 2026,
    director: 'Sofia Andrade',
    cast: ['Pedro Lacerda', 'Mila Torres', 'Jonas Reis'],
    overview:
      'Dois irmãos herdam uma oficina centenária e descobrem que cada mecanismo guarda uma fração da memória da cidade. Quando o relógio principal para, toda a metrópole congela.',
    score: 8.1,
    voteCount: 810,
    palette: PALETTES[5],
    motif: 'gears',
    times: ['12:40', '15:50', '19:00', '21:40'],
  },
  {
    id: 'mare-baixa',
    title: 'Maré Baixa',
    tagline: 'O oceano devolve tudo. Inclusive segredos.',
    genres: ['Suspense', 'Drama'],
    duration: 109,
    rating: '16',
    year: 2026,
    director: 'Júlia Saraiva',
    cast: ['Renata Kim', 'Bento Arruda', 'Tatiana Coelho'],
    overview:
      'Durante a menor maré do século, uma vila costeira encontra uma cápsula lacrada sob os recifes — contendo gravações que reabrem um mistério de trinta anos.',
    score: 7.8,
    voteCount: 512,
    palette: PALETTES[2],
    motif: 'waves',
    times: ['14:40', '17:50', '21:00'],
  },
  {
    id: 'arquitetura-do-som',
    title: 'Frequência Zero',
    tagline: 'Cada nota ressoa no limite da mente.',
    genres: ['Drama', 'Ficção científica'],
    duration: 121,
    rating: '12',
    year: 2026,
    director: 'Lucas Castilho',
    cast: ['Andréa Guimarães', 'Vítor Cunha'],
    overview:
      'Uma engenheira acústica projeta uma sala de concertos matematicamente perfeita, mas os primeiros ensaios revelam fenômenos temporais inesperados a cada acorde.',
    score: 8.3,
    voteCount: 690,
    palette: PALETTES[0],
    motif: 'orbit',
    times: ['16:10', '19:40', '22:15'],
  },
]

export const UPCOMING_LOCAL_FILMS: Film[] = [
  {
    id: 'estrelas-de-cobalto',
    title: 'Estrelas de Cobalto',
    tagline: 'A primeira colônia além de Netuno.',
    genres: ['Ficção científica', 'Aventura'],
    duration: 142,
    rating: '12',
    year: 2026,
    director: 'Camila Rezende',
    cast: ['Arthur Meireles', 'Helena Dantas'],
    overview: 'A tripulação da nave Cobalto VII enfrenta uma tempestade magnética ao tentar estabelecer o primeiro posto avançado humano fora do sistema solar.',
    score: 8.6,
    releaseDate: toISODate(new Date(Date.now() + 1000 * 60 * 60 * 24 * 12)),
    palette: PALETTES[0],
    motif: 'orb',
  },
  {
    id: 'sombra-no-vidro',
    title: 'Reflexo Urbano',
    tagline: 'Nem toda testemunha diz a verdade.',
    genres: ['Suspense'],
    duration: 114,
    rating: '16',
    year: 2026,
    director: 'Rodrigo Paes',
    cast: ['Diego Tavares', 'Mônica Leite'],
    overview: 'Um fotógrafo noturno registra acidentalmente o encontro entre duas figuras influentes da capital e passa a ser perseguido pelas ruas chuvosas de São Paulo.',
    score: 8.0,
    releaseDate: toISODate(new Date(Date.now() + 1000 * 60 * 60 * 24 * 19)),
    palette: PALETTES[4],
    motif: 'rails',
  },
  {
    id: 'vento-norte',
    title: 'Guardiões do Gelo',
    tagline: 'Uma jornada épica pelos confins árticos.',
    genres: ['Animação', 'Aventura'],
    duration: 102,
    rating: 'L',
    year: 2026,
    director: 'Estúdio Boreal',
    cast: ['Lara Campos', 'Theo Martins'],
    overview: 'Dois jovens exploradores atravessam geleiras encantadas para restaurar a aurora boreal antes do solstício de inverno.',
    score: 8.8,
    releaseDate: toISODate(new Date(Date.now() + 1000 * 60 * 60 * 24 * 26)),
    palette: PALETTES[1],
    motif: 'waves',
  },
]

export const RATING_COLORS: Record<Rating, string> = {
  L: '#0c9447',
  '10': '#0f7dc2',
  '12': '#d9a406',
  '14': '#e8731a',
  '16': '#d6191f',
  '18': '#111827',
}

const TIME_POOL = ['11:20', '13:00', '13:50', '15:10', '16:30', '17:40', '18:50', '19:30', '20:40', '21:20', '22:30', '23:15']

export function nextDays(n: number, from = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => toISODate(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)))
}

function timesFor(film: Film) {
  if (film.times && film.times.length > 0) return film.times
  const rand = seededRandom(`times-${film.id}`)
  const picked = TIME_POOL.filter(() => rand() < 0.36)
  return (picked.length >= 2 ? picked : ['16:30', '19:30', '22:30']).slice(0, 4)
}

export interface CustomSessionInput {
  id: string
  filmId: string
  cinemaId: string
  roomId: string
  roomNumber: number
  date: string
  time: string
  format: Format
}

export function computeSessionPrices(
  technology: string,
  pricing: PricingConfig = DEFAULT_PRICING,
): { inteiraPrice: number; meiaPrice: number } {
  const surcharge =
    technology.includes('VIP') ? pricing.vipSurcharge : technology.includes('IMAX') ? pricing.imaxSurcharge : 0
  const inteiraPrice = pricing.inteira + surcharge
  const meiaPrice = Math.round(inteiraPrice / 2)
  return { inteiraPrice, meiaPrice }
}

export function sessionsFor(
  film: Film,
  date: string,
  cinemaId = 'ct-paulista',
  cinemas: CinemaUnit[] = DEFAULT_CINEMAS,
  rooms: RoomUnit[] = DEFAULT_ROOMS,
  pricing: PricingConfig = DEFAULT_PRICING,
  customSessions: CustomSessionInput[] = [],
): Session[] {
  const cinema = cinemas.find((c) => c.id === cinemaId) ?? cinemas[0] ?? DEFAULT_CINEMAS[0]
  const cinemaRooms = rooms.filter((r) => r.cinemaId === cinema.id)
  const fallbackRooms = cinemaRooms.length > 0 ? cinemaRooms : DEFAULT_ROOMS.slice(0, 3)

  const explicit = customSessions
    .filter((cs) => cs.filmId === film.id && cs.date === date && cs.cinemaId === cinema.id)
    .map((cs) => {
      const roomObj = fallbackRooms.find((r) => r.id === cs.roomId || r.number === cs.roomNumber) ?? fallbackRooms[0]
      const tech = roomObj?.technology ?? 'Laser 4K'
      const prices = computeSessionPrices(tech, pricing)
      return {
        id: cs.id,
        filmId: film.id,
        cinemaId: cinema.id,
        cinemaName: cinema.name,
        date: cs.date,
        time: cs.time,
        room: roomObj?.number ?? cs.roomNumber,
        roomName: roomObj?.name ?? `Sala ${cs.roomNumber}`,
        technology: tech,
        format: cs.format,
        ...prices,
      }
    })

  if (explicit.length > 0) {
    return explicit.sort((a, b) => a.time.localeCompare(b.time))
  }

  const rand = seededRandom(`rooms-${film.id}-${cinema.id}`)
  const base = Math.floor(rand() * fallbackRooms.length)
  const kidsFirst = film.genres.some((g) => /anima|famí/i.test(g))

  return timesFor(film).map((time, i) => {
    const format: Format = kidsFirst || i % 2 === 1 ? 'Dublado' : 'Legendado'
    const roomObj = fallbackRooms[(base + i) % fallbackRooms.length]
    const prices = computeSessionPrices(roomObj.technology, pricing)
    return {
      id: `${film.id}__${cinema.id}__${date}__${time.replace(':', '')}__${roomObj.number}${format[0]}`,
      filmId: film.id,
      cinemaId: cinema.id,
      cinemaName: cinema.name,
      date,
      time,
      room: roomObj.number,
      roomName: roomObj.name,
      technology: roomObj.technology,
      format,
      ...prices,
    }
  })
}

export function nextSession(
  film: Film,
  cinemaId = 'ct-paulista',
  cinemas: CinemaUnit[] = DEFAULT_CINEMAS,
  rooms: RoomUnit[] = DEFAULT_ROOMS,
  pricing: PricingConfig = DEFAULT_PRICING,
  customSessions: CustomSessionInput[] = [],
): Session | undefined {
  for (const d of nextDays(7)) {
    const s = sessionsFor(film, d, cinemaId, cinemas, rooms, pricing, customSessions).find((x) => !isPast(x.date, x.time))
    if (s) return s
  }
}

export function getSession(
  id: string | undefined,
  cinemas: CinemaUnit[] = DEFAULT_CINEMAS,
  rooms: RoomUnit[] = DEFAULT_ROOMS,
  pricing: PricingConfig = DEFAULT_PRICING,
): Session | undefined {
  if (!id) return
  const parts = id.split('__')
  if (parts.length === 5) {
    const [filmId, cinemaId, date, hhmm, roomFmt] = parts
    if (!filmId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}$/.test(hhmm) || !roomFmt) return
    const cinema = cinemas.find((c) => c.id === cinemaId) ?? cinemas[0] ?? DEFAULT_CINEMAS[0]
    const roomNum = Number(roomFmt[0]) || 1
    const roomObj = rooms.find((r) => r.cinemaId === cinema.id && r.number === roomNum) ?? rooms[0]
    const tech = roomObj?.technology ?? 'Laser 4K'
    const prices = computeSessionPrices(tech, pricing)
    return {
      id,
      filmId,
      cinemaId: cinema.id,
      cinemaName: cinema.name,
      date,
      time: `${hhmm.slice(0, 2)}:${hhmm.slice(2)}`,
      room: roomNum,
      roomName: roomObj?.name ?? `Sala ${roomNum}`,
      technology: tech,
      format: roomFmt[1] === 'D' ? 'Dublado' : 'Legendado',
      ...prices,
    }
  }
  // Legacy single-underscore fallback compatibility
  const [filmId, date, hhmm, roomFmt] = id.split('_')
  if (!filmId || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !/^\d{4}$/.test(hhmm ?? '') || !roomFmt) return
  const roomNum = Number(roomFmt[0]) || 1
  const prices = computeSessionPrices('Laser 4K', pricing)
  return {
    id,
    filmId,
    cinemaId: 'ct-paulista',
    cinemaName: 'CineTeste Paulista',
    date,
    time: `${hhmm.slice(0, 2)}:${hhmm.slice(2)}`,
    room: roomNum,
    roomName: `Sala ${roomNum} · Laser 4K`,
    technology: 'Laser 4K',
    format: roomFmt[1] === 'D' ? 'Dublado' : 'Legendado',
    ...prices,
  }
}

export const TICKET_PRICES = { inteira: 48, meia: 24 } as const
export type TicketKind = keyof typeof TICKET_PRICES
export const MAX_SEATS = 8

export type SnackCategory = 'Pipoca' | 'Combos' | 'Bebidas' | 'Doces'

export interface Snack {
  id: string
  name: string
  description: string
  price: number
  category: SnackCategory
  size?: 'P' | 'M' | 'G'
  cups?: 1 | 2
  active?: boolean
}

export const SNACKS: Snack[] = [
  { id: 'pipoca-p', name: 'Pipoca Pequena', description: 'Salgada na hora com manteiga clarificada.', price: 19, category: 'Pipoca', size: 'P', active: true },
  { id: 'pipoca-m', name: 'Pipoca Média', description: 'Salgada ou caramelizada. Ideal para um.', price: 25, category: 'Pipoca', size: 'M', active: true },
  { id: 'pipoca-g', name: 'Pipoca Grande CineTeste', description: 'Balde colecionável azul-elétrico. Para dividir.', price: 32, category: 'Pipoca', size: 'G', active: true },
  { id: 'combo-solo', name: 'Combo Solo Electric', description: 'Pipoca média + bebida 500 ml.', price: 36, category: 'Combos', size: 'M', cups: 1, active: true },
  { id: 'combo-dupla', name: 'Combo Dupla Premier', description: 'Pipoca grande + 2 bebidas 500 ml.', price: 56, category: 'Combos', size: 'G', cups: 2, active: true },
  { id: 'refri', name: 'Refrigerante Gelado', description: '500 ml, normal ou zero açúcar.', price: 12, category: 'Bebidas', active: true },
  { id: 'agua', name: 'Água Mineral Crystal', description: '500 ml, com ou sem gás.', price: 7, category: 'Bebidas', active: true },
  { id: 'cha', name: 'Chá Gelado Artesanal', description: 'Pêssego ou limão siciliano, 450 ml.', price: 12, category: 'Bebidas', active: true },
  { id: 'chocolate', name: 'Chocolate Belga ao Leite', description: 'Barra artesanal de 90 g.', price: 12, category: 'Doces', active: true },
  { id: 'gomas', name: 'Balas de Goma CineMix', description: 'Sortidas, embalagem 120 g.', price: 10, category: 'Doces', active: true },
  { id: 'nachos', name: 'Nachos Supreme', description: 'Tortilhas crocantes com cheddar quente.', price: 26, category: 'Doces', active: true },
]

export const getSnack = (id: string, list: Snack[] = SNACKS) => list.find((s) => s.id === id)
