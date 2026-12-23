import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { nextDays, nextSession, sessionsFor, type Film, type Rating, type Session } from '../data/catalog'
import { tmdbBackdropSrcSet, tmdbHeroBackdropSrcSet, tmdbImageUrl, useNowPlaying, usePopular, useUpcoming } from '../data/tmdb'
import { usePageVisible, usePrefersReducedMotion } from '../lib/device'
import { brl, formatDayMonth, formatDuration, isPast } from '../lib/format'
import { useReveal } from '../lib/useReveal'
import { usePlatform } from '../store/platform'
import { MotifArt, Poster } from '../components/Poster'
import { RatingBadge } from '../components/RatingBadge'
import { ButtonLink, Section } from '../components/ui'

const seatsUrl = (sessionId: string) => `/compra/${sessionId}/assentos`
const detailsUrl = (filmId: string) => `/filme/${filmId}`

export default function Home() {
  const { data, isLoading } = useNowPlaying()
  const films = useMemo(() => data?.films ?? [], [data?.films])
  const [trailer, setTrailer] = useState<Film | null>(null)

  const [query, setQuery] = useState('')
  const [genreFilter, setGenreFilter] = useState('Todos')
  const [ratingFilter, setRatingFilter] = useState<'Todas' | Rating>('Todas')
  const [formatFilter, setFormatFilter] = useState<'Todos' | 'Hoje' | 'Legendado' | 'Dublado'>('Todos')

  const cinemas = usePlatform((s) => s.cinemas)
  const rooms = usePlatform((s) => s.rooms)
  const pricing = usePlatform((s) => s.pricing)
  const customSessions = usePlatform((s) => s.customSessions)
  const selectedCinemaId = usePlatform((s) => s.selectedCinemaId)
  const currentCinema = cinemas.find((c) => c.id === selectedCinemaId) ?? cinemas[0]

  const allGenres = useMemo(() => {
    const set = new Set<string>()
    for (const f of films) {
      for (const g of f.genres) set.add(g)
    }
    return ['Todos', ...Array.from(set).sort()]
  }, [films])

  const filteredFilms = useMemo(() => {
    const q = query.trim().toLowerCase()
    const today = nextDays(1)[0]

    return films.filter((film) => {
      if (q) {
        const hay = [film.title, film.overview, film.director ?? '', ...film.cast, ...film.genres].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (genreFilter !== 'Todos' && !film.genres.includes(genreFilter)) return false
      if (ratingFilter !== 'Todas' && film.rating !== ratingFilter) return false

      if (formatFilter !== 'Todos') {
        const daySessions = sessionsFor(film, today, selectedCinemaId, cinemas, rooms, pricing, customSessions)
        if (formatFilter === 'Hoje') {
          if (!daySessions.some((s) => !isPast(s.date, s.time))) return false
        } else if (!daySessions.some((s) => s.format === formatFilter)) {
          return false
        }
      }
      return true
    })
  }, [films, query, genreFilter, ratingFilter, formatFilter, selectedCinemaId, cinemas, rooms, pricing, customSessions])

  const hasActiveFilters = query.trim() !== '' || genreFilter !== 'Todos' || ratingFilter !== 'Todas' || formatFilter !== 'Todos'

  return (
    <div>
      {films.length > 0 ? <Featured films={films.slice(0, 5)} onTrailer={setTrailer} /> : <div className="skeleton h-[78svh] min-h-[520px]" />}

      <NextSessions films={films} loading={isLoading} />

      <Section id="em-cartaz" className="scroll-mt-20 pt-16 pb-8 sm:pt-20">
        <SectionTitle
          eyebrow={`Em cartaz · ${currentCinema?.name ?? 'CineTeste'}`}
          title="Programação completa."
        >
          {data?.source === 'local' && (
            <p className="max-w-xs text-xs text-subtle">Catálogo de demonstração ativo. Configure TMDB_TOKEN para sincronizar estreias em tempo real.</p>
          )}
        </SectionTitle>

        {/* Barra de busca e filtros */}
        <div className="mt-8 rounded-3xl border border-line bg-surface/90 p-3.5 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className="relative">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar filme, gênero, direção ou elenco…"
                aria-label="Buscar filme"
                className="h-11 w-full rounded-xl border border-line bg-elevated/80 pr-4 pl-10 text-sm text-fg placeholder:text-subtle outline-none transition focus:border-accent"
              />
              <svg
                viewBox="0 0 24 24"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-accent"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </div>

            <select
              aria-label="Filtrar por gênero"
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              className="h-11 rounded-xl border border-line bg-elevated/80 px-3.5 text-sm text-fg outline-none transition focus:border-accent"
            >
              {allGenres.map((g) => (
                <option key={g} value={g}>
                  {g === 'Todos' ? 'Gênero: Todos' : g}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por classificação indicativa"
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value as 'Todas' | Rating)}
              className="h-11 rounded-xl border border-line bg-elevated/80 px-3.5 text-sm text-fg outline-none transition focus:border-accent"
            >
              <option value="Todas">Classificação: Todas</option>
              <option value="L">Livre (L)</option>
              <option value="10">10 anos</option>
              <option value="12">12 anos</option>
              <option value="14">14 anos</option>
              <option value="16">16 anos</option>
              <option value="18">18 anos</option>
            </select>

            <select
              aria-label="Filtrar por disponibilidade"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as 'Todos' | 'Hoje' | 'Legendado' | 'Dublado')}
              className="h-11 rounded-xl border border-line bg-elevated/80 px-3.5 text-sm text-fg outline-none transition focus:border-accent"
            >
              <option value="Todos">Disponibilidade: Todas</option>
              <option value="Hoje">Com sessões hoje</option>
              <option value="Legendado">Legendado</option>
              <option value="Dublado">Dublado</option>
            </select>
          </div>

          {hasActiveFilters && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3 text-xs text-muted">
              <span>
                {filteredFilms.length} {filteredFilms.length === 1 ? 'filme encontrado' : 'filmes encontrados'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setGenreFilter('Todos')
                  setRatingFilter('Todas')
                  setFormatFilter('Todos')
                }}
                className="font-medium text-accent hover:underline"
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>

        {filteredFilms.length === 0 && !isLoading ? (
          <div className="mt-10 rounded-3xl border border-line bg-surface p-8 text-center sm:p-10">
            <p className="text-lg font-semibold">Nenhum filme encontrado com esses filtros.</p>
            <p className="mt-1 text-sm text-muted">Tente buscar por outro título ou redefinir os filtros selecionados.</p>
          </div>
        ) : (
          <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 sm:gap-y-12 lg:grid-cols-3">
            {isLoading
              ? Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton aspect-video rounded-2xl" />)
              : filteredFilms.map((film) => <FilmCard key={film.id} film={film} onTrailer={setTrailer} />)}
          </div>
        )}
      </Section>

      <PopularSection />
      <Upcoming />
      <RoomSection />
      <SnackSection />
      <TrailerModal film={trailer} onClose={() => setTrailer(null)} />
    </div>
  )
}

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="headline mt-2 text-2xl sm:text-4xl">{title}</h2>
      </div>
      {children}
    </div>
  )
}

const SLIDE_MS = 8000

function Featured({ films, onTrailer }: { films: Film[]; onTrailer: (f: Film) => void }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const pageVisible = usePageVisible()
  const reducedMotion = usePrefersReducedMotion()
  const cinemas = usePlatform((s) => s.cinemas)
  const rooms = usePlatform((s) => s.rooms)
  const pricing = usePlatform((s) => s.pricing)
  const customSessions = usePlatform((s) => s.customSessions)
  const selectedCinemaId = usePlatform((s) => s.selectedCinemaId)

  const safeIndex = films.length > 0 ? index % films.length : 0
  const film = films[safeIndex] ?? films[0]
  const next = nextSession(film, selectedCinemaId, cinemas, rooms, pricing, customSessions)
  const today = nextDays(1)[0]
  const todaySessions = sessionsFor(film, today, selectedCinemaId, cinemas, rooms, pricing, customSessions).filter(
    (s) => !isPast(s.date, s.time),
  )

  const isRunning = !paused && pageVisible && !reducedMotion && films.length > 1

  useEffect(() => {
    if (!isRunning) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % films.length), SLIDE_MS)
    return () => window.clearTimeout(t)
  }, [safeIndex, isRunning, films.length])

  const nextSlideIdx = (safeIndex + 1) % films.length
  const prevSlideIdx = (safeIndex - 1 + films.length) % films.length

  return (
    <section
      className="grain relative h-[80svh] min-h-[520px] max-h-[840px] overflow-hidden sm:min-h-[580px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carrossel"
      aria-label="Filmes em destaque"
    >
      {films.map((f, i) => {
        const shouldMountImage = i === safeIndex || i === nextSlideIdx || i === prevSlideIdx
        const heroSrcSet = tmdbHeroBackdropSrcSet(f.backdropHd ?? f.backdrop)
        const heroFallbackSrc = tmdbImageUrl(f.backdrop ?? f.backdropHd, 'w1280') ?? f.backdrop ?? f.backdropHd
        return (
          <div
            key={f.id}
            aria-hidden={i !== safeIndex}
            className={`absolute inset-0 transition-opacity duration-[1200ms] ease-cinema ${i === safeIndex ? 'opacity-100' : 'opacity-0'}`}
          >
            {f.backdrop && shouldMountImage ? (
              <img
                src={heroFallbackSrc}
                srcSet={heroSrcSet}
                sizes={heroSrcSet ? '100vw' : undefined}
                alt=""
                fetchPriority={i === 0 ? 'high' : 'low'}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding={i === 0 ? 'sync' : 'async'}
                className={`h-full w-full object-cover object-[center_20%] transition-transform duration-[9000ms] ease-linear ${
                  i === safeIndex && !reducedMotion ? 'scale-105' : 'scale-100'
                }`}
              />
            ) : !f.backdrop ? (
              <MotifArt motif={f.motif ?? 'orb'} palette={f.palette} wide className="h-full w-full" />
            ) : null}
          </div>
        )
      })}
      <div className="absolute inset-0 bg-gradient-to-t from-[#02040a] via-[#02040a]/45 to-[#02040a]/35" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#02040a]/92 via-[#02040a]/50 to-transparent" />

      <Section className="relative flex h-full flex-col justify-end pb-10 sm:pb-14">
        <div key={film.id} className="max-w-xl animate-[fade-up_.85s_var(--ease-cinema)_both]">
          <p className="eyebrow">
            Em destaque{next ? ` · ${next.cinemaName} · ${next.roomName}` : ''}
          </p>
          {film.logo ? (
            <img
              src={film.logo}
              alt={film.title}
              decoding="async"
              className="mt-4 max-h-24 max-w-[260px] object-contain object-left drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)] sm:max-h-28 sm:max-w-[340px]"
            />
          ) : (
            <h1 className="headline mt-3 text-3xl sm:text-5xl lg:text-6xl">{film.title}</h1>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-white/80 sm:mt-5 sm:text-sm">
            {film.rating && <RatingBadge rating={film.rating} />}
            {film.score ? <span className="font-semibold text-accent">★ {film.score.toFixed(1)}</span> : null}
            {film.year && <span>{film.year}</span>}
            {film.duration && <span>· {formatDuration(film.duration)}</span>}
            {film.genres.length > 0 && <span>· {film.genres.slice(0, 2).join(', ')}</span>}
          </div>
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-white/75 sm:mt-4 sm:text-[0.95rem]">{film.overview}</p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
            {next && (
              <ButtonLink to={seatsUrl(next.id)} variant="accent">
                Comprar ingresso
              </ButtonLink>
            )}
            <ButtonLink to={detailsUrl(film.id)} variant="ghost">
              Ver detalhes
            </ButtonLink>
            {film.trailer && (
              <button
                type="button"
                onClick={() => onTrailer(film)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-sm font-medium backdrop-blur-md transition hover:border-accent/50 hover:bg-white/15 sm:px-5 sm:text-[0.95rem]"
              >
                <PlayIcon /> Trailer
              </button>
            )}
            {todaySessions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-1">
                <span className="mr-1 text-xs text-white/55">Hoje</span>
                {todaySessions.slice(0, 3).map((s) => (
                  <Link
                    viewTransition
                    key={s.id}
                    to={seatsUrl(s.id)}
                    className="rounded-full border border-white/20 bg-black/40 px-2.5 py-1 text-xs tabular-nums text-white/90 transition hover:border-accent hover:text-accent"
                  >
                    {s.time}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 hidden gap-3 md:flex md:justify-end" role="tablist" aria-label="Escolher destaque">
          {films.map((f, i) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={i === safeIndex}
              aria-label={f.title}
              onClick={() => setIndex(i)}
              className={`group relative aspect-video w-36 overflow-hidden rounded-xl ring-1 transition duration-500 ${
                i === safeIndex ? 'ring-accent shadow-[0_0_24px_-4px_rgba(56,189,248,0.5)]' : 'opacity-55 ring-white/15 hover:opacity-90'
              }`}
            >
              {f.backdrop ? (
                <img
                  src={tmdbImageUrl(f.backdrop, 'w780') ?? f.backdrop}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <MotifArt motif={f.motif ?? 'orb'} palette={f.palette} wide className="h-full w-full" />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent px-2 pt-4 pb-1.5 text-left text-[0.68rem] font-semibold leading-tight">
                <span className="line-clamp-1">{f.title}</span>
              </span>
              {i === safeIndex && (
                <span
                  key={`${safeIndex}-${isRunning}`}
                  className="absolute bottom-0 left-0 h-0.5 bg-accent"
                  style={{ animation: isRunning ? `progress ${SLIDE_MS}ms linear forwards` : 'none', width: isRunning ? undefined : '100%' }}
                />
              )}
            </button>
          ))}
        </div>

        {films.length > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2 md:hidden" role="tablist" aria-label="Escolher destaque">
            {films.map((f, i) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={i === safeIndex}
                aria-label={f.title}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all ${i === safeIndex ? 'w-7 bg-accent' : 'w-2 bg-white/30'}`}
              />
            ))}
          </div>
        )}
      </Section>
    </section>
  )
}

function NextSessions({ films, loading }: { films: Film[]; loading: boolean }) {
  const cinemas = usePlatform((s) => s.cinemas)
  const rooms = usePlatform((s) => s.rooms)
  const pricing = usePlatform((s) => s.pricing)
  const customSessions = usePlatform((s) => s.customSessions)
  const selectedCinemaId = usePlatform((s) => s.selectedCinemaId)

  const days = nextDays(2)
  const upcoming: { film: Film; session: Session }[] = []
  for (const d of days) {
    for (const film of films) {
      for (const session of sessionsFor(film, d, selectedCinemaId, cinemas, rooms, pricing, customSessions)) {
        if (!isPast(session.date, session.time)) upcoming.push({ film, session })
      }
    }
    if (upcoming.length >= 12) break
  }
  upcoming.sort((a, b) => (a.session.date + a.session.time).localeCompare(b.session.date + b.session.time))
  const today = days[0]

  return (
    <Section className="pt-12 sm:pt-16">
      <SectionTitle eyebrow="Próximas sessões" title="Começando em breve." />
      <Rail className="mt-6">
        {loading
          ? Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-[108px] w-[min(310px,calc(100vw-2.75rem))] shrink-0 rounded-2xl" />)
          : upcoming.slice(0, 14).map(({ film, session }) => (
              <Link
                viewTransition
                key={session.id}
                to={seatsUrl(session.id)}
                className="group flex w-[min(310px,calc(100vw-2.75rem))] shrink-0 snap-start items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 pr-3.5 transition hover:border-accent/50 hover:bg-elevated sm:gap-4 sm:p-3 sm:pr-4"
              >
                <Backdrop film={film} className="w-24 shrink-0 rounded-xl sm:w-28" sizes="112px" />
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-bold tabular-nums tracking-tight text-white sm:text-2xl">
                    {session.time}
                    {session.date !== today && <span className="ml-2 text-xs font-medium text-accent">amanhã</span>}
                  </p>
                  <p className="truncate text-sm font-semibold">{film.title}</p>
                  <p className="truncate text-xs text-muted">
                    {session.roomName} · {session.format}
                  </p>
                </div>
                <span className="text-lg text-accent opacity-70 transition group-hover:translate-x-0.5 group-hover:opacity-100">›</span>
              </Link>
            ))}
      </Rail>
    </Section>
  )
}

function Backdrop({
  film,
  className = '',
  hd = false,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
}: {
  film: Film
  className?: string
  hd?: boolean
  sizes?: string
}) {
  const baseUrl = hd ? (film.backdropHd ?? film.backdrop) : film.backdrop
  const srcSet = tmdbBackdropSrcSet(baseUrl)
  const src = tmdbImageUrl(baseUrl, 'w780') ?? baseUrl
  return (
    <div className={`relative aspect-video overflow-hidden bg-elevated ${className}`}>
      {baseUrl ? (
        <img
          src={src}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <MotifArt motif={film.motif ?? 'orb'} palette={film.palette} wide className="absolute inset-0 h-full w-full" />
      )}
    </div>
  )
}

const FilmCard = memo(function FilmCard({ film, onTrailer }: { film: Film; onTrailer: (f: Film) => void }) {
  const cinemas = usePlatform((s) => s.cinemas)
  const rooms = usePlatform((s) => s.rooms)
  const pricing = usePlatform((s) => s.pricing)
  const customSessions = usePlatform((s) => s.customSessions)
  const selectedCinemaId = usePlatform((s) => s.selectedCinemaId)

  const next = nextSession(film, selectedCinemaId, cinemas, rooms, pricing, customSessions)
  const today = nextDays(1)[0]
  const todaySessions = sessionsFor(film, today, selectedCinemaId, cinemas, rooms, pricing, customSessions).filter(
    (s) => !isPast(s.date, s.time),
  )

  return (
    <article className="group flex flex-col">
      <div className="relative overflow-hidden rounded-2xl ring-1 ring-line transition duration-700 ease-cinema group-hover:shadow-[0_24px_70px_-18px_rgba(37,99,235,0.45)] group-hover:ring-accent/50">
        <Link viewTransition to={detailsUrl(film.id)} aria-label={`Ver detalhes de ${film.title}`} className="block">
          <Backdrop film={film} className="transition duration-[1100ms] ease-cinema group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#02040a]/95 via-[#02040a]/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4">
            {film.logo ? (
              <img
                src={film.logo}
                alt={film.title}
                loading="lazy"
                decoding="async"
                className="max-h-14 max-w-[65%] object-contain object-left drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]"
              />
            ) : (
              <p className="text-xl font-bold leading-tight tracking-tight text-white">{film.title}</p>
            )}
          </div>
        </Link>
        {film.rating && <RatingBadge rating={film.rating} className="absolute top-3 right-3" />}
        {film.trailer && (
          <button
            type="button"
            onClick={() => onTrailer(film)}
            aria-label={`Trailer de ${film.title}`}
            className="absolute right-3 bottom-3 flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-3 text-xs font-medium text-white backdrop-blur-md transition [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 hover:border-accent hover:text-accent focus-visible:opacity-100"
          >
            <PlayIcon /> Trailer
          </button>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link viewTransition to={detailsUrl(film.id)} className="line-clamp-1 font-semibold text-fg transition hover:text-accent">
            {film.title}
          </Link>
          <p className="mt-0.5 line-clamp-1 text-xs text-muted">
            {[film.duration && formatDuration(film.duration), film.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'Em cartaz'}
          </p>
        </div>
        {film.score ? <span className="shrink-0 text-sm font-semibold text-accent">★ {film.score.toFixed(1)}</span> : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {(todaySessions.length ? todaySessions : next ? [next] : []).slice(0, 4).map((s) => (
          <Link
            viewTransition
            key={s.id}
            to={seatsUrl(s.id)}
            className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs tabular-nums text-fg/85 transition hover:border-accent hover:bg-accent/15 hover:text-accent"
          >
            {s.date === today ? s.time : `${formatDayMonth(s.date)} ${s.time}`}
          </Link>
        ))}
        <Link
          viewTransition
          to={detailsUrl(film.id)}
          className="ml-auto text-xs font-medium text-accent hover:underline"
        >
          Detalhes ›
        </Link>
      </div>
    </article>
  )
})

function PopularSection() {
  const { data: popular } = usePopular()
  if (!popular || popular.length === 0) return null
  return (
    <Section id="populares" className="scroll-mt-20 pt-16 sm:pt-20">
      <SectionTitle eyebrow="Mais procurados" title="Filmes populares." />
      <Rail className="mt-6">
        {popular.map((film) => (
          <Link
            viewTransition
            key={film.id}
            to={detailsUrl(film.id)}
            className="group w-[144px] shrink-0 snap-start sm:w-[195px]"
          >
            <div className="overflow-hidden rounded-2xl ring-1 ring-line transition duration-500 group-hover:ring-accent/60">
              <Poster film={film} sizes="(max-width: 640px) 144px, 195px" className="transition duration-700 group-hover:scale-105" />
            </div>
            <p className="mt-3 line-clamp-1 text-sm font-semibold transition group-hover:text-accent">{film.title}</p>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
              {film.score ? <span className="font-semibold text-accent">★ {film.score.toFixed(1)}</span> : null}
              <span className="truncate">{film.genres[0] ?? 'Cinema'}</span>
            </div>
          </Link>
        ))}
      </Rail>
    </Section>
  )
}

function Upcoming() {
  const { data: all } = useUpcoming()
  const { data: playing } = useNowPlaying()
  const showing = new Set(playing?.films.map((f) => f.id))
  const data = all?.filter((f) => !showing.has(f.id))
  if (!data || data.length === 0) return null
  return (
    <Section className="pt-16 sm:pt-20">
      <SectionTitle eyebrow="Em breve no CineTeste" title="Próximas estreias." />
      <Rail className="mt-6">
        {data.map((film) => (
          <Link viewTransition key={film.id} to={detailsUrl(film.id)} className="group w-[140px] shrink-0 snap-start sm:w-[185px]">
            <Poster film={film} bare sizes="(max-width: 640px) 140px, 185px" className="opacity-90 ring-1 ring-line transition group-hover:opacity-100 group-hover:ring-accent/50" />
            <p className="mt-3 line-clamp-1 text-sm font-semibold group-hover:text-accent">{film.title}</p>
            {film.releaseDate && <p className="text-xs font-medium text-accent">Estreia {formatDayMonth(film.releaseDate)}</p>}
          </Link>
        ))}
      </Rail>
    </Section>
  )
}

function Rail({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  const arrow =
    'absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface/90 text-lg text-accent backdrop-blur-md transition hover:border-accent hover:bg-elevated md:grid'
  return (
    <div className={`group/rail relative ${className}`}>
      <div
        ref={ref}
        className="-mx-4 flex snap-x gap-3.5 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:-mx-8 sm:gap-4 sm:scroll-px-8 sm:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <button type="button" onClick={() => scroll(-1)} aria-label="Anterior" className={`${arrow} -left-5 opacity-0 group-hover/rail:opacity-100`}>
        ‹
      </button>
      <button type="button" onClick={() => scroll(1)} aria-label="Próximo" className={`${arrow} -right-5 opacity-0 group-hover/rail:opacity-100`}>
        ›
      </button>
    </div>
  )
}

function TrailerModal({ film, onClose }: { film: Film | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (film && !d.open) d.showModal()
    if (!film && d.open) d.close()
  }, [film])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(1100px,calc(100%-1.5rem))] overflow-visible bg-transparent p-0 backdrop:bg-black/85 backdrop:backdrop-blur-sm open:animate-[dialog-in_.32s_var(--ease-cinema)] sm:w-[min(1100px,calc(100%-2rem))]"
    >
      {film?.trailer && (
        <div>
          <div className="mb-3 flex items-center justify-between text-fg">
            <p className="truncate pr-3 font-semibold">{film.title}</p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar trailer"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-fg"
            >
              ✕
            </button>
          </div>
          <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-black shadow-2xl">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${film.trailer}?autoplay=1&rel=0&modestbranding=1`}
              title={`Trailer de ${film.title}`}
              loading="lazy"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
        </div>
      )}
    </dialog>
  )
}

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 text-accent" fill="currentColor" aria-hidden>
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
  </svg>
)

function RoomSection() {
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)
  return (
    <section ref={ref} id="a-sala" className="mt-20 scroll-mt-14 border-y border-line bg-surface/80 py-16 sm:mt-24 sm:py-24">
      <Section className="grid gap-10 sm:gap-12 md:grid-cols-[1.1fr_1fr] md:items-center">
        <div>
          <p data-reveal className="eyebrow">
            Arquitetura 3D
          </p>
          <h2 data-reveal className="headline mt-3 text-3xl sm:text-5xl">
            Escolha sua poltrona <span className="text-accent">dentro da sala em 3D.</span>
          </h2>
          <p data-reveal className="mt-5 max-w-lg text-base text-muted sm:text-lg">
            Antes de fechar a compra, explore o auditório em tempo real: gire a câmera, alterne ângulos e sente em qualquer poltrona para testar a visão exata da tela.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-line bg-line">
          {[
            ['120', 'poltronas reclináveis de couro'],
            ['13 m', 'de tela curva Laser 4K'],
            ['64', 'canais Dolby Atmos'],
            ['1,4 m', 'de espaçamento entre fileiras'],
          ].map(([big, small], i) => (
            <div key={big} data-reveal={i * 0.08} className="bg-surface p-5 sm:p-8">
              <p className="headline text-2xl text-accent sm:text-4xl">{big}</p>
              <p className="mt-2 text-xs text-muted sm:text-sm">{small}</p>
            </div>
          ))}
        </div>
      </Section>
    </section>
  )
}

function SnackSection() {
  const ref = useRef<HTMLDivElement>(null)
  const snacks = usePlatform((s) => s.snacks)
  useReveal(ref)
  return (
    <div ref={ref}>
      <Section id="bomboniere" className="scroll-mt-16 py-16 sm:py-24">
        <div className="grid items-center gap-10 sm:gap-12 md:grid-cols-2">
          <div>
            <p data-reveal className="eyebrow">
              Bomboniere CineTeste
            </p>
            <h2 data-reveal className="headline mt-3 text-3xl sm:text-5xl">
              Pipoca artesanal. <span className="text-accent">Entregue na sua poltrona.</span>
            </h2>
            <p data-reveal className="mt-5 text-base text-muted sm:text-lg">
              Monte seu combo com visualização 3D interativa durante a compra do ingresso e evite filas no foyer.
            </p>
          </div>
          <ul data-reveal className="divide-y divide-line rounded-3xl border border-line bg-surface px-5 sm:px-7">
            {snacks.slice(0, 4).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-4 sm:py-5">
                <div className="min-w-0">
                  <p className="font-semibold text-fg">{s.name}</p>
                  <p className="text-xs text-muted sm:text-sm">{s.description}</p>
                </div>
                <span className="shrink-0 tabular-nums font-semibold text-accent">{brl(s.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </div>
  )
}
