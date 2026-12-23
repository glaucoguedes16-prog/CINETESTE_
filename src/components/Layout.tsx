import { useEffect, useState } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { CINEMA } from '../data/catalog'
import { useAccount } from '../store/account'
import { usePlatform } from '../store/platform'
import { AccountButton } from './Account'
import { Logo } from './ui'

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const { pathname } = useLocation()
  const user = useAccount((s) => s.user)
  const cinemas = usePlatform((s) => s.cinemas)
  const selectedCinemaId = usePlatform((s) => s.selectedCinemaId)
  const setSelectedCinemaId = usePlatform((s) => s.setSelectedCinemaId)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    setMobileMenu(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileMenu) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenu(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileMenu])

  const link = 'text-[0.82rem] font-medium text-fg/75 transition-colors hover:text-accent'

  return (
    <header
      style={{ viewTransitionName: 'site-header' }}
      className={`fixed inset-x-0 top-0 z-50 transition-[background,border-color] duration-500 ${
        scrolled || mobileMenu ? 'glass border-b border-line' : 'border-b border-transparent bg-gradient-to-b from-black/75 to-transparent'
      }`}
    >
      <nav className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-6">
          <Link viewTransition to="/" aria-label="CineTeste, início" className="shrink-0 text-[0.85rem] text-fg">
            <Logo />
          </Link>

          <div className="hidden items-center gap-6 lg:flex">
            <Link viewTransition to="/#em-cartaz" className={link}>
              Em cartaz
            </Link>
            <Link viewTransition to="/#populares" className={link}>
              Populares
            </Link>
            <Link viewTransition to="/#a-sala" className={link}>
              Sala 3D
            </Link>
            <Link viewTransition to="/#bomboniere" className={link}>
              Bomboniere
            </Link>
            {user?.role === 'admin' && (
              <Link
                viewTransition
                to="/admin"
                className="rounded-full border border-accent/40 bg-accent/15 px-3 py-1 text-xs font-semibold text-accent transition hover:bg-accent/25"
              >
                Painel Admin
              </Link>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="relative hidden sm:block">
            <select
              aria-label="Selecionar unidade CineTeste"
              value={selectedCinemaId}
              onChange={(e) => setSelectedCinemaId(e.target.value)}
              className="h-8 appearance-none rounded-full border border-line bg-surface/90 pr-7 pl-3 text-xs font-medium text-fg/90 outline-none transition hover:border-accent/50 focus:border-accent"
            >
              {cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[0.55rem] text-accent">▼</span>
          </div>

          <AccountButton />

          <Link
            viewTransition
            to="/#em-cartaz"
            className="hidden rounded-full bg-gradient-to-r from-[#2563eb] to-[#38bdf8] px-4 py-1.5 text-[0.78rem] font-semibold text-white shadow-[0_4px_20px_-4px_rgba(37,99,235,0.65)] transition hover:brightness-110 sm:inline-flex"
          >
            Ingressos
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenu((m) => !m)}
            aria-label={mobileMenu ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenu}
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface/80 text-fg lg:hidden"
          >
            {mobileMenu ? '✕' : '☰'}
          </button>
        </div>
      </nav>

      {mobileMenu && (
        <div className="border-t border-line bg-surface px-4 py-5 sm:px-8 lg:hidden">
          <div className="mb-4 sm:hidden">
            <label className="mb-1 block text-[0.68rem] uppercase tracking-wider text-muted">Unidade</label>
            <select
              value={selectedCinemaId}
              onChange={(e) => setSelectedCinemaId(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-elevated px-3 text-sm text-fg"
            >
              {cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.city}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link viewTransition to="/#em-cartaz" onClick={() => setMobileMenu(false)} className="py-1.5 text-fg/85 hover:text-accent">
              Em cartaz
            </Link>
            <Link viewTransition to="/#populares" onClick={() => setMobileMenu(false)} className="py-1.5 text-fg/85 hover:text-accent">
              Filmes populares
            </Link>
            <Link viewTransition to="/#a-sala" onClick={() => setMobileMenu(false)} className="py-1.5 text-fg/85 hover:text-accent">
              Sala 3D interativa
            </Link>
            <Link viewTransition to="/#bomboniere" onClick={() => setMobileMenu(false)} className="py-1.5 text-fg/85 hover:text-accent">
              Bomboniere
            </Link>
            {user && (
              <Link viewTransition to="/meus-ingressos" onClick={() => setMobileMenu(false)} className="py-1.5 text-fg/85 hover:text-accent">
                Meus ingressos
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link viewTransition to="/admin" onClick={() => setMobileMenu(false)} className="py-1.5 font-semibold text-accent">
                Painel Administrativo
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  )
}

export function Footer() {
  const cinemas = usePlatform((s) => s.cinemas)
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[1160px] gap-10 px-4 py-14 text-sm text-muted sm:grid-cols-[1.4fr_1fr_1fr] sm:px-8">
        <div className="space-y-3">
          <Logo className="text-fg" />
          <p className="max-w-xs leading-relaxed">
            {CINEMA.tagline} Salas equipadas com projeção Laser 4K, IMAX e áudio espacial Dolby Atmos.
          </p>
        </div>
        <div className="space-y-2">
          <p className="font-semibold text-fg">Unidades CineTeste</p>
          {cinemas.map((c) => (
            <p key={c.id} className="text-xs leading-relaxed">
              <span className="font-medium text-fg/90">{c.name}:</span> {c.address}
            </p>
          ))}
        </div>
        <div className="space-y-2">
          <p className="font-semibold text-fg">Sobre a plataforma</p>
          <p className="text-xs leading-relaxed">
            Plataforma demonstrativa de bilheteria digital com visualização 3D em tempo real. Nenhum pagamento real é processado.
          </p>
          <p className="text-xs leading-relaxed text-subtle">
            Dados e imagens de filmes fornecidos pela API do TMDB. Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
          </p>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2 border-t border-line/60 px-4 py-6 text-xs text-subtle sm:px-8">
        <p>© {new Date().getFullYear()} CineTeste. Todos os direitos reservados.</p>
        <p>Experiência 3D WebGL · React + Three.js</p>
      </div>
    </footer>
  )
}

function HashScroll() {
  const { hash, key } = useLocation()
  useEffect(() => {
    if (!hash) return
    const id = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }))
    return () => cancelAnimationFrame(id)
  }, [hash, key])
  return null
}

export function RootLayout() {
  return (
    <>
      <Nav />
      <main>
        <Outlet />
      </main>
      <Footer />
      <HashScroll />
      <ScrollRestoration />
    </>
  )
}
