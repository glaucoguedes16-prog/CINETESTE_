import { QueryClient, useQuery } from '@tanstack/react-query'
import { isCompactScreen, prefersSaveData } from '../lib/device'
import { toISODate } from '../lib/format'
import { LOCAL_FILMS, UPCOMING_LOCAL_FILMS, paletteFor, type Film, type Rating } from './catalog'
import { usePlatform } from '../store/platform'

const IMG = 'https://image.tmdb.org/t/p'
export type TmdbImageSize = 'w342' | 'w500' | 'w780' | 'w1280' | 'original'

const TMDB_SIZE_RE = /^(https:\/\/image\.tmdb\.org\/t\/p\/)(?:w\d+|original)(\/.+)$/

export function tmdbImageUrl(url: string | undefined, size: TmdbImageSize): string | undefined {
  if (!url) return undefined
  const m = TMDB_SIZE_RE.exec(url)
  if (!m) return url
  return `${m[1]}${size}${m[2]}`
}

export function tmdbBackdropSrcSet(url: string | undefined): string | undefined {
  if (!url || !TMDB_SIZE_RE.test(url)) return undefined
  const w780 = tmdbImageUrl(url, 'w780')
  const w1280 = tmdbImageUrl(url, 'w1280')
  if (!w780 || !w1280) return undefined
  if (prefersSaveData()) return `${w780} 780w`
  return `${w780} 780w, ${w1280} 1280w`
}

export function tmdbHeroBackdropSrcSet(url: string | undefined): string | undefined {
  if (!url || !TMDB_SIZE_RE.test(url)) return undefined
  const w780 = tmdbImageUrl(url, 'w780')
  const w1280 = tmdbImageUrl(url, 'w1280')
  if (!w780 || !w1280) return undefined
  if (prefersSaveData() || isCompactScreen(767)) return `${w780} 780w, ${w1280} 1280w`
  const orig = tmdbImageUrl(url, 'original')
  return orig ? `${w780} 780w, ${w1280} 1280w, ${orig} 1920w` : `${w780} 780w, ${w1280} 1280w`
}

export function tmdbPosterSrcSet(url: string | undefined): string | undefined {
  if (!url || !TMDB_SIZE_RE.test(url)) return undefined
  const w342 = tmdbImageUrl(url, 'w342')
  const w500 = tmdbImageUrl(url, 'w500')
  if (!w342 || !w500) return undefined
  return `${w342} 342w, ${w500} 500w`
}

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60 * 30, retry: 1, refetchOnWindowFocus: false } },
})

interface TmdbMovie {
  id: number
  title: string
  overview: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  genre_ids?: number[]
  vote_average?: number
  vote_count?: number
  popularity?: number
}

interface TmdbDetails extends TmdbMovie {
  runtime: number | null
  tagline: string
  genres: { id: number; name: string }[]
  credits?: { cast: { name: string }[]; crew: { job: string; name: string }[] }
  release_dates?: { results: { iso_3166_1: string; release_dates: { certification: string }[] }[] }
  videos?: { results: { key: string; site: string; type: string; iso_639_1: string; official: boolean }[] }
  images?: {
    logos: { file_path: string; iso_639_1: string | null; aspect_ratio: number }[]
    backdrops?: { file_path: string; iso_639_1: string | null; vote_average: number; width: number }[]
  }
}

const PUBLIC_TMDB_TOKEN = (import.meta.env.VITE_TMDB_TOKEN ?? '').trim()

async function tmdb<T>(path: string, params: Record<string, string> = {}, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams({ language: 'pt-BR', ...params })
  const res = await fetch(`/api/tmdb${path}?${qs}`, { signal })
  if (res.ok && res.headers.get('content-type')?.includes('json')) {
    return res.json()
  }
  if (PUBLIC_TMDB_TOKEN) {
    const direct = new URL(`https://api.themoviedb.org/3${path}`)
    qs.forEach((v, k) => direct.searchParams.set(k, v))
    const isV3 = PUBLIC_TMDB_TOKEN.length < 40
    if (isV3) direct.searchParams.set('api_key', PUBLIC_TMDB_TOKEN)
    const directRes = await fetch(direct, {
      headers: isV3 ? {} : { Authorization: `Bearer ${PUBLIC_TMDB_TOKEN}` },
      signal,
    })
    if (directRes.ok) return directRes.json()
  }
  throw new Error(`TMDB ${res.status}`)
}

const RATINGS = new Set<string>(['L', '10', '12', '14', '16', '18'])
const DETAILS_PARAMS = {
  append_to_response: 'credits,release_dates,videos,images',
  include_video_language: 'pt,en',
  include_image_language: 'pt,en,null',
}

function pickTrailer(d: Partial<TmdbDetails>) {
  const yt = d.videos?.results.filter((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')) ?? []
  const score = (v: (typeof yt)[number]) => (v.iso_639_1 === 'pt' ? 4 : 0) + (v.type === 'Trailer' ? 2 : 0) + (v.official ? 1 : 0)
  return yt.sort((a, b) => score(b) - score(a))[0]?.key
}

function pickScreen(d: Partial<TmdbDetails>, fallback: string | null) {
  const clean = (d.images?.backdrops ?? [])
    .filter((b) => b.iso_639_1 === null && b.width >= 1280)
    .sort((a, b) => b.vote_average - a.vote_average)[0]
  const path = clean?.file_path ?? fallback
  const size = isCompactScreen(767) || prefersSaveData() ? 'w780' : 'w1280'
  return path ? `${IMG}/${size}${path}` : undefined
}

function pickLogo(d: Partial<TmdbDetails>) {
  const logos = d.images?.logos ?? []
  const best = logos.find((l) => l.iso_639_1 === 'pt') ?? logos.find((l) => l.iso_639_1 === 'en') ?? logos[0]
  return best ? `${IMG}/w500${best.file_path}` : undefined
}

function toFilm(m: TmdbMovie | TmdbDetails, genreNames: Map<number, string>): Film {
  const id = String(m.id)
  const d = m as Partial<TmdbDetails>
  const cert = d.release_dates?.results
    .find((r) => r.iso_3166_1 === 'BR')
    ?.release_dates.map((x) => x.certification)
    .find((c) => RATINGS.has(c))
  const compact = isCompactScreen(767) || prefersSaveData()
  return {
    id,
    title: m.title,
    tagline: d.tagline || undefined,
    overview: m.overview || 'Sinopse ainda não disponível em português.',
    genres: d.genres?.map((g) => g.name) ?? m.genre_ids?.map((g) => genreNames.get(g)).filter((g): g is string => !!g) ?? [],
    duration: d.runtime || undefined,
    rating: cert as Rating | undefined,
    year: m.release_date ? Number(m.release_date.slice(0, 4)) : undefined,
    releaseDate: m.release_date || undefined,
    score: m.vote_average ? Math.round(m.vote_average * 10) / 10 : undefined,
    voteCount: m.vote_count,
    director: d.credits?.crew.find((c) => c.job === 'Director')?.name,
    cast: d.credits?.cast.slice(0, 6).map((c) => c.name) ?? [],
    poster: m.poster_path ? `${IMG}/${compact ? 'w342' : 'w500'}${m.poster_path}` : undefined,
    backdrop: m.backdrop_path ? `${IMG}/${compact ? 'w780' : 'w1280'}${m.backdrop_path}` : undefined,
    backdropHd: m.backdrop_path ? `${IMG}/${compact ? 'w1280' : 'original'}${m.backdrop_path}` : undefined,
    screen: pickScreen(d, m.backdrop_path),
    logo: pickLogo(d),
    trailer: pickTrailer(d),
    palette: paletteFor(id),
  }
}

const getGenres = (signal?: AbortSignal) =>
  queryClient.fetchQuery({
    queryKey: ['genres'],
    queryFn: () =>
      tmdb<{ genres: { id: number; name: string }[] }>('/genre/movie/list', {}, signal).then(
        (r) => new Map(r.genres.map((g) => [g.id, g.name])),
      ),
    staleTime: Infinity,
  })

export interface NowPlaying {
  source: 'tmdb' | 'local'
  films: Film[]
}

async function fetchNowPlaying(signal?: AbortSignal): Promise<NowPlaying> {
  const [list, names] = await Promise.all([
    tmdb<{ results: TmdbMovie[] }>('/movie/now_playing', { region: 'BR', page: '1' }, signal),
    getGenres(signal),
  ])
  const base = list.results
    .filter((m) => m.poster_path && m.backdrop_path)
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    .slice(0, 12)
  if (base.length === 0) throw new Error('sem filmes')
  const films = await Promise.all(
    base.map((m) =>
      tmdb<TmdbDetails>(`/movie/${m.id}`, DETAILS_PARAMS, signal)
        .then((d) => toFilm({ ...d, vote_average: m.vote_average, vote_count: m.vote_count }, names))
        .catch(() => toFilm(m, names)),
    ),
  )
  films.forEach((f) => queryClient.setQueryData(['film', f.id], f))
  return { source: 'tmdb', films }
}

async function fetchPopular(signal?: AbortSignal): Promise<Film[]> {
  try {
    const [list, names] = await Promise.all([
      tmdb<{ results: TmdbMovie[] }>('/movie/popular', { region: 'BR', page: '1' }, signal),
      getGenres(signal),
    ])
    const base = list.results.filter((m) => m.poster_path).slice(0, 10)
    if (base.length === 0) return [...LOCAL_FILMS].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    return base.map((m) => toFilm(m, names))
  } catch {
    return [...LOCAL_FILMS].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  }
}

async function fetchUpcoming(signal?: AbortSignal): Promise<Film[]> {
  try {
    const [list, names] = await Promise.all([
      tmdb<{ results: TmdbMovie[] }>('/movie/upcoming', { region: 'BR', page: '1' }, signal),
      getGenres(signal),
    ])
    const today = toISODate(new Date())
    const results = list.results
      .filter((m) => m.poster_path && m.release_date > today)
      .sort((a, b) => a.release_date.localeCompare(b.release_date))
      .slice(0, 12)
      .map((m) => toFilm(m, names))
    return results.length > 0 ? results : UPCOMING_LOCAL_FILMS
  } catch {
    return UPCOMING_LOCAL_FILMS
  }
}

async function fetchFilm(id: string, signal?: AbortSignal): Promise<Film> {
  const custom = usePlatform.getState().customMovies.find((f) => f.id === id)
  if (custom) return custom
  const local = [...LOCAL_FILMS, ...UPCOMING_LOCAL_FILMS].find((f) => f.id === id)
  if (local) return local
  if (!/^\d+$/.test(id)) throw new Error('Filme não encontrado')
  const d = await tmdb<TmdbDetails>(`/movie/${id}`, DETAILS_PARAMS, signal)
  return toFilm(d, new Map())
}

const LOCAL: NowPlaying = { source: 'local', films: LOCAL_FILMS }

export function useNowPlaying() {
  const customMovies = usePlatform((s) => s.customMovies)
  const q = useQuery({
    queryKey: ['now-playing'],
    queryFn: ({ signal }) => fetchNowPlaying(signal),
    retry: false,
    refetchOnWindowFocus: false,
  })

  const baseData = q.isError && !q.data ? LOCAL : q.data
  if (!baseData) return q

  const mergedFilms = [...customMovies, ...baseData.films.filter((f) => !customMovies.some((c) => c.id === f.id))]
  return {
    ...q,
    isLoading: false,
    data: { source: baseData.source, films: mergedFilms },
  }
}

export const usePopular = () => useQuery({ queryKey: ['popular'], queryFn: ({ signal }) => fetchPopular(signal) })
export const useUpcoming = () => useQuery({ queryKey: ['upcoming'], queryFn: ({ signal }) => fetchUpcoming(signal) })

export function useFilm(id: string | undefined) {
  return useQuery({
    queryKey: ['film', id],
    queryFn: ({ signal }) => fetchFilm(id!, signal),
    enabled: !!id,
    placeholderData: () => {
      const custom = usePlatform.getState().customMovies.find((f) => f.id === id)
      if (custom) return custom
      return queryClient.getQueryData<NowPlaying>(['now-playing'])?.films.find((f) => f.id === id)
    },
  })
}
