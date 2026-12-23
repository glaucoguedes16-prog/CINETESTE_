import { tmdbPosterSrcSet } from '../data/tmdb'
import { useId } from 'react'
import type { Film, Motif } from '../data/catalog'
import { RatingBadge } from './RatingBadge'

export function MotifArt({ motif, palette, className, wide = false }: { motif: Motif; palette: Film['palette']; className?: string; wide?: boolean }) {
  const uid = useId().replace(/:/g, '')
  const [bg, mid, hi] = palette
  const g = (n: string) => `${n}-${uid}`

  return (
    <svg viewBox={wide ? '-160 40 520 260' : '0 0 200 300'} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={g('bg')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bg} />
          <stop offset="0.65" stopColor={mid} stopOpacity="0.65" />
          <stop offset="1" stopColor={bg} />
        </linearGradient>
        <radialGradient id={g('glow')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={hi} />
          <stop offset="0.6" stopColor={hi} stopOpacity="0.28" />
          <stop offset="1" stopColor={hi} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('fade')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.45" stopColor="#02040a" stopOpacity="0" />
          <stop offset="1" stopColor="#02040a" stopOpacity="0.88" />
        </linearGradient>
      </defs>
      <rect x="-1000" width="2200" height="300" fill={`url(#${g('bg')})`} />

      {motif === 'orb' && (
        <>
          <circle cx="100" cy="150" r="120" fill={`url(#${g('glow')})`} opacity="0.55" />
          <circle cx="100" cy="150" r="46" fill={hi} />
          <rect x="-1000" y="168" width="2200" height="132" fill={bg} opacity="0.92" />
          <line x1="-1000" y1="168" x2="1200" y2="168" stroke={hi} strokeWidth="0.9" />
          <circle cx="100" cy="190" r="46" fill={hi} opacity="0.14" />
        </>
      )}

      {motif === 'rails' && (
        <>
          <circle cx="100" cy="120" r="70" fill={`url(#${g('glow')})`} opacity="0.7" />
          {[-1, 1].map((s) => (
            <line key={s} x1={100 + s * 3} y1="122" x2={100 + s * 120} y2="300" stroke={hi} strokeWidth="1.6" />
          ))}
          {Array.from({ length: 12 }, (_, i) => {
            const t = Math.pow(i / 11, 2.2)
            const y = 124 + t * 176
            const w = 4 + t * 118
            return <line key={i} x1={100 - w} y1={y} x2={100 + w} y2={y} stroke={hi} strokeOpacity="0.38" strokeWidth={0.5 + t * 2.5} />
          })}
        </>
      )}

      {motif === 'waves' &&
        Array.from({ length: 14 }, (_, i) => {
          const y = 120 + i * 13
          const a = 4 + i * 0.6
          const d = `M -310 ${y} ` + Array.from({ length: 33 }, (_, k) => `Q ${k * 25 - 297.5} ${y + (k % 2 ? a : -a)} ${k * 25 - 285} ${y}`).join(' ')
          return <path key={i} d={d} fill="none" stroke={hi} strokeOpacity={0.18 + i * 0.05} strokeWidth="1.3" />
        })}
      {motif === 'waves' && <circle cx="140" cy="80" r="16" fill={hi} opacity="0.88" />}

      {motif === 'orbit' && (
        <>
          {[38, 62, 88].map((r, i) => (
            <ellipse key={r} cx="100" cy="140" rx={r} ry={r * 0.36} fill="none" stroke={hi} strokeOpacity={0.6 - i * 0.15} transform="rotate(-18 100 140)" />
          ))}
          <circle cx="100" cy="140" r="22" fill={mid} />
          <circle cx="100" cy="140" r="22" fill={`url(#${g('glow')})`} opacity="0.6" />
          <circle cx="172" cy="122" r="6" fill={hi} />
          {Array.from({ length: 26 }, (_, i) => (
            <circle key={i} cx={(i * 73) % 200} cy={(i * 131) % 260} r={i % 5 === 0 ? 1.2 : 0.6} fill="#fff" opacity="0.75" />
          ))}
        </>
      )}

      {motif === 'eclipse' && (
        <>
          <circle cx="100" cy="130" r="95" fill={`url(#${g('glow')})`} opacity="0.75" />
          <circle cx="100" cy="130" r="52" fill={hi} />
          <circle cx="106" cy="126" r="51" fill={bg} />
        </>
      )}

      {motif === 'gears' && (
        <>
          <circle cx="100" cy="135" r="90" fill={`url(#${g('glow')})`} opacity="0.45" />
          {[70, 52, 34].map((r, i) => (
            <circle key={r} cx="100" cy="135" r={r} fill="none" stroke={hi} strokeWidth={i === 0 ? 6 : 1.2} strokeDasharray={i === 0 ? '3 4' : undefined} strokeOpacity={0.8 - i * 0.2} />
          ))}
          <line x1="100" y1="135" x2="100" y2="92" stroke={hi} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="100" y1="135" x2="128" y2="150" stroke={hi} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="100" cy="135" r="4" fill={hi} />
        </>
      )}

      <rect x="-1000" width="2200" height="300" fill={`url(#${g('fade')})`} />
    </svg>
  )
}

export function Poster({ film, className = '', bare = false, sizes = '(max-width: 640px) 160px, 240px' }: { film: Film; className?: string; bare?: boolean; sizes?: string }) {
  const srcSet = tmdbPosterSrcSet(film.poster)
  return (
    <div className={`relative aspect-[2/3] overflow-hidden rounded-2xl bg-elevated ${className}`}>
      {film.poster ? (
        <img src={film.poster} srcSet={srcSet} sizes={srcSet ? sizes : undefined} alt={`Pôster de ${film.title}`} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <MotifArt motif={film.motif ?? 'orb'} palette={film.palette} className="absolute inset-0 h-full w-full" />
          {!bare && (
            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-accent">{film.genres[0]}</p>
              <p className="mt-1 text-lg font-bold leading-tight tracking-tight text-white">{film.title}</p>
            </div>
          )}
        </>
      )}
      {!bare && film.rating && <RatingBadge rating={film.rating} className="absolute top-3 right-3" />}
    </div>
  )
}
