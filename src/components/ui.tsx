import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-medium transition duration-300 ease-cinema disabled:pointer-events-none disabled:opacity-35 active:scale-[0.97]'
const variants = {
  primary: 'bg-fg text-ink hover:bg-white',
  accent: 'bg-gradient-to-r from-[#2563eb] to-[#38bdf8] text-white shadow-[0_8px_28px_-6px_rgba(37,99,235,0.65)] hover:brightness-110',
  ghost: 'border border-white/15 text-fg hover:border-accent/50 hover:bg-accent/10',
  danger: 'border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20',
  link: 'text-accent hover:underline underline-offset-4',
}
const sizes = { sm: 'h-9 px-4 text-sm', md: 'h-11 px-5 sm:px-6 text-[0.95rem]', lg: 'h-12 sm:h-13 px-6 sm:px-8 text-[0.98rem] sm:text-base' }

type Style = { variant?: keyof typeof variants; size?: keyof typeof sizes }

export function Button({ variant = 'primary', size = 'md', className = '', ...rest }: ComponentProps<'button'> & Style) {
  return <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest} />
}

export function ButtonLink({ variant = 'primary', size = 'md', className = '', ...rest }: ComponentProps<typeof Link> & Style) {
  return <Link viewTransition className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest} />
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 10,
  label,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  label: string
}) {
  const btn =
    'grid h-9 w-9 sm:h-8 sm:w-8 place-items-center rounded-full border border-white/15 text-lg leading-none transition hover:border-accent hover:text-accent active:scale-95 disabled:opacity-25 disabled:hover:border-white/15'
  return (
    <div className="flex items-center gap-2.5 sm:gap-3" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Remover ${label}`}>
        −
      </button>
      <span className="min-w-6 text-center tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Adicionar ${label}`}>
        +
      </button>
    </div>
  )
}

export function Section({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`mx-auto w-full max-w-[1160px] px-4 sm:px-8 ${className}`}>
      {children}
    </section>
  )
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-[1.15em] font-bold tracking-tight sm:gap-2.5 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-[1.25em] w-[1.25em] shrink-0" aria-hidden>
        <defs>
          <linearGradient id="cineteste-logo-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="30" height="30" rx="8" fill="#060f24" stroke="#1e3a8a" strokeWidth="1.5" />
        <path d="M21.5 11A7.5 7.5 0 1 0 21.5 21" fill="none" stroke="url(#cineteste-logo-grad)" strokeWidth="2.8" strokeLinecap="round" />
        <polygon points="15.5,12.5 22.5,16 15.5,19.5" fill="#f8fafc" />
      </svg>
      <span>
        Cine<span className="bg-gradient-to-r from-[#38bdf8] to-[#60a5fa] bg-clip-text text-transparent">Teste</span>
      </span>
    </span>
  )
}
