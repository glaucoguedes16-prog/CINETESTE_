import { RATING_COLORS, type Rating } from '../data/catalog'

export function RatingBadge({ rating, className = '' }: { rating: Rating; className?: string }) {
  return (
    <span
      className={`inline-grid h-6 min-w-6 place-items-center rounded-md px-1.5 text-[0.7rem] font-bold text-white ring-1 ring-white/20 ${className}`}
      style={{ background: RATING_COLORS[rating] }}
      title={rating === 'L' ? 'Livre para todos os públicos' : `Não recomendado para menores de ${rating} anos`}
    >
      {rating}
    </span>
  )
}
