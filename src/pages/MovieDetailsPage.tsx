import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { nextDays, sessionsFor } from '../data/catalog'
import { tmdbHeroBackdropSrcSet, tmdbImageUrl, useFilm } from '../data/tmdb'
import { brl, dayLabel, dayNumber, formatDateLong, formatDuration, isPast } from '../lib/format'
import { usePlatform } from '../store/platform'
import { PageLoader } from '../components/Checkout'
import { MotifArt, Poster } from '../components/Poster'
import { RatingBadge } from '../components/RatingBadge'
import { ButtonLink, Section } from '../components/ui'

export default function MovieDetailsPage() {
  const { id } = useParams()
  const filmQuery = useFilm(id)

  const cinemas = usePlatform((s) => s.cinemas)
  const rooms = usePlatform((s) => s.rooms)
  const pricing = usePlatform((s) => s.pricing)
  const customSessions = usePlatform((s) => s.customSessions)
  const selectedCinemaId = usePlatform((s) => s.selectedCinemaId)
  const setSelectedCinemaId = usePlatform((s) => s.setSelectedCinemaId)

  const days = nextDays(7)
  const [selectedDate, setSelectedDate] = useState(days[0])
  const [formatFilter, setFormatFilter] = useState<'Todos' | 'Legendado' | 'Dublado'>('Todos')
  const [showTrailer, setShowTrailer] = useState(false)

  if (filmQuery.isError) return <Navigate to="/" replace />
  if (!filmQuery.data) return <PageLoader label="Carregando detalhes do filme…" />

  const film = filmQuery.data
  const currentCinema = cinemas.find((c) => c.id === selectedCinemaId) ?? cinemas[0]

  const allSessions = sessionsFor(film, selectedDate, selectedCinemaId, cinemas, rooms, pricing, customSessions)
  const visibleSessions = allSessions.filter((s) => formatFilter === 'Todos' || s.format === formatFilter)
  const firstAvailable = visibleSessions.find((s) => !isPast(s.date, s.time)) ?? visibleSessions[0]

  const heroSrcSet = tmdbHeroBackdropSrcSet(film.backdropHd ?? film.backdrop)
  const heroSrc = tmdbImageUrl(film.backdrop ?? film.backdropHd, 'w1280') ?? film.backdrop ?? film.backdropHd

  return (
    <div className="min-h-dvh bg-ink pb-20 sm:pb-24">
      {/* Hero Banner */}
      <div className="relative min-h-[480px] overflow-hidden pt-20 pb-10 sm:min-h-[540px] sm:pt-24 sm:pb-12">
        <div className="absolute inset-0">
          {film.backdrop ? (
            <img
              src={heroSrc}
              srcSet={heroSrcSet}
              sizes={heroSrcSet ? '100vw' : undefined}
              alt=""
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-[center_20%] opacity-45"
            />
          ) : (
            <MotifArt motif={film.motif ?? 'orb'} palette={film.palette} wide className="h-full w-full opacity-50" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#02040a] via-[#02040a]/75 to-[#02040a]/55" />
        </div>

        <Section className="relative z-10">
          <Link viewTransition to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
            ‹ Voltar para programação
          </Link>

          <div className="mt-6 grid gap-8 md:grid-cols-[240px_1fr] lg:grid-cols-[270px_1fr] lg:gap-12">
            <Poster film={film} sizes="(max-width: 768px) 208px, 270px" className="mx-auto w-48 shadow-2xl ring-1 ring-line sm:w-52 md:w-full" />

            <div className="flex flex-col justify-end">
              <div className="flex flex-wrap items-center gap-2.5">
                {film.rating && <RatingBadge rating={film.rating} />}
                {film.score ? (
                  <span className="rounded-full border border-accent/35 bg-accent/15 px-3 py-0.5 text-xs font-bold text-accent">
                    ★ {film.score.toFixed(1)} TMDB
                  </span>
                ) : null}
                {film.year && <span className="text-sm text-muted">{film.year}</span>}
                {film.duration && <span className="text-sm text-muted">· {formatDuration(film.duration)}</span>}
              </div>

              <h1 className="headline mt-4 text-3xl sm:text-5xl lg:text-6xl">{film.title}</h1>
              {film.tagline && <p className="mt-2 text-base font-medium text-accent-soft sm:text-lg">{film.tagline}</p>}

              {film.genres.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {film.genres.map((g) => (
                    <span key={g} className="rounded-full border border-line bg-surface/90 px-3 py-1 text-xs font-medium text-fg/85">
                      {g}
                    </span>
                  ))}
                </div>
              )}

              <p className="mt-6 max-w-2xl text-sm leading-relaxed text-fg/85 sm:text-base">{film.overview}</p>

              <div className="mt-6 grid gap-4 border-t border-line pt-5 text-sm sm:grid-cols-2">
                {film.director && (
                  <div>
                    <p className="eyebrow">Direção</p>
                    <p className="mt-1 font-medium text-fg">{film.director}</p>
                  </div>
                )}
                {film.cast.length > 0 && (
                  <div>
                    <p className="eyebrow">Elenco principal</p>
                    <p className="mt-1 text-fg/85">{film.cast.join(', ')}</p>
                  </div>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-8">
                {firstAvailable && (
                  <ButtonLink to={`/compra/${firstAvailable.id}/assentos`} variant="accent" size="lg">
                    Comprar ingresso
                  </ButtonLink>
                )}
                {film.trailer && (
                  <button
                    type="button"
                    onClick={() => setShowTrailer((t) => !t)}
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-surface px-5 text-sm font-medium text-fg transition hover:border-accent hover:text-accent sm:h-13 sm:px-6 sm:text-base"
                  >
                    {showTrailer ? 'Fechar trailer' : '▶ Assistir trailer'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </Section>
      </div>

      {/* Inline Trailer */}
      {showTrailer && film.trailer && (
        <Section className="mt-4">
          <div className="aspect-video overflow-hidden rounded-3xl border border-line bg-black shadow-2xl">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${film.trailer}?autoplay=1&rel=0`}
              title={`Trailer de ${film.title}`}
              loading="lazy"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
        </Section>
      )}

      {/* Sessões e Horários */}
      <Section className="mt-10 sm:mt-12">
        <div className="rounded-3xl border border-line bg-surface p-4 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Programação e Ingressos</p>
              <h2 className="headline mt-2 text-2xl sm:text-3xl">Escolha o cinema, data e horário.</h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(['Todos', 'Legendado', 'Dublado'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    formatFilter === fmt
                      ? 'bg-accent text-ink'
                      : 'border border-line bg-elevated text-fg/80 hover:border-accent/50'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Seletor de Cinema */}
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {cinemas.map((c) => {
              const active = c.id === currentCinema?.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCinemaId(c.id)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active ? 'border-accent bg-accent/12' : 'border-line bg-elevated/60 hover:border-white/25'
                  }`}
                >
                  <p className="font-semibold text-fg">{c.name}</p>
                  <p className="mt-0.5 text-xs text-accent">{c.city}</p>
                  <p className="mt-1 line-clamp-1 text-xs text-muted">{c.address}</p>
                </button>
              )
            })}
          </div>

          {/* Seletor de Data */}
          <div className="mt-6 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {days.map((d) => {
              const active = d === selectedDate
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`flex min-w-[74px] shrink-0 flex-col items-center rounded-2xl border px-3 py-2.5 transition sm:min-w-[78px] ${
                    active
                      ? 'border-accent bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] text-white shadow-lg'
                      : 'border-line bg-elevated/60 text-fg/80 hover:border-accent/40'
                  }`}
                >
                  <span className="text-[0.68rem] font-semibold uppercase tracking-wider opacity-80">{dayLabel(d)}</span>
                  <span className="mt-0.5 text-lg font-bold tabular-nums">{dayNumber(d)}</span>
                </button>
              )
            })}
          </div>

          <p className="mt-4 text-xs text-muted">
            Exibindo sessões para <span className="font-medium text-fg">{formatDateLong(selectedDate)}</span> em{' '}
            <span className="font-medium text-accent">{currentCinema?.name}</span>
          </p>

          {/* Grade de Sessões */}
          {visibleSessions.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-line bg-elevated/40 p-6 text-sm text-muted">
              Nenhuma sessão disponível para o filtro selecionado nesta data.
            </p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleSessions.map((s) => {
                const past = isPast(s.date, s.time)
                return (
                  <div
                    key={s.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition sm:p-5 ${
                      past
                        ? 'border-line/50 bg-elevated/25 opacity-45'
                        : 'border-line bg-elevated/80 hover:border-accent/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-2xl font-bold tabular-nums tracking-tight text-white sm:text-3xl">{s.time}</span>
                        <span className="rounded-full border border-accent/35 bg-accent/10 px-2.5 py-0.5 text-[0.68rem] font-semibold text-accent">
                          {s.format}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-fg">{s.roomName}</p>
                      <p className="mt-1 text-xs text-muted">
                        Inteira {brl(s.inteiraPrice)} · Meia {brl(s.meiaPrice)}
                      </p>
                    </div>

                    <div className="mt-5">
                      {past ? (
                        <span className="inline-flex h-10 w-full items-center justify-center rounded-full border border-white/10 text-xs text-muted">
                          Sessão encerrada
                        </span>
                      ) : (
                        <ButtonLink to={`/compra/${s.id}/assentos`} variant="accent" size="sm" className="w-full">
                          Escolher poltronas em 3D
                        </ButtonLink>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </Section>
    </div>
  )
}
