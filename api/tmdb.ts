export const config = { runtime: 'edge' }

const ALLOWED_PREFIXES = ['movie/', 'genre/', 'search/movie', 'configuration']

export default async function handler(req: Request) {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 })
  const token = process.env.TMDB_TOKEN ?? ''
  const url = new URL(req.url)
  const path = (url.searchParams.get('__path') ?? '').replace(/^\/+/, '').replace(/[^\w/.-]/g, '')
  if (!path || path.includes('..') || !ALLOWED_PREFIXES.some((p) => path.startsWith(p))) {
    return new Response(JSON.stringify({ error: 'Rota TMDB não permitida.' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    })
  }
  const target = new URL(`https://api.themoviedb.org/3/${path}`)
  url.searchParams.forEach((v, k) => k !== 'api_key' && k !== '__path' && target.searchParams.set(k, v))
  const isV3Key = token.length > 0 && token.length < 40
  if (isV3Key) target.searchParams.set('api_key', token)

  const res = await fetch(target, { headers: isV3Key || !token ? {} : { Authorization: `Bearer ${token}` } })
  return new Response(res.body, {
    status: res.status,
    headers: {
      'content-type': res.headers.get('content-type') ?? 'application/json',
      'cache-control': res.ok ? 'public, s-maxage=1800, stale-while-revalidate=86400' : 'no-store',
    },
  })
}
