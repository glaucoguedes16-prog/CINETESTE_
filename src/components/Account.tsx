import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { cineApi } from '../services/api'
import { initials, useAccount } from '../store/account'
import { Button, Logo } from './ui'

export function AccountButton({ compact = false }: { compact?: boolean }) {
  const user = useAccount((s) => s.user)
  const openAuth = useAccount((s) => s.openAuth)
  const logout = useAccount((s) => s.logout)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => openAuth('login')}
        className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[0.8rem] font-medium text-fg/90 transition hover:border-accent/60 hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
        </svg>
        {!compact && 'Entrar'}
      </button>
    )
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Conta de ${user.name}`}
        className="flex items-center gap-2 rounded-full border border-accent/40 bg-elevated p-0.5 pr-2.5 text-left transition hover:border-accent"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#2563eb] to-[#38bdf8] text-[0.7rem] font-bold text-white">
          {initials(user.name)}
        </span>
        {!compact && <span className="hidden max-w-[110px] truncate text-xs font-medium text-fg md:block">{user.name.split(' ')[0]}</span>}
      </button>

      <div
        role="menu"
        className={`glass absolute top-11 right-0 z-50 w-64 origin-top-right rounded-2xl border border-line p-2 shadow-2xl transition duration-200 ${
          open ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
        }`}
      >
        <div className="px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            {user.role === 'admin' && (
              <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[0.62rem] font-bold uppercase tracking-wider text-accent">
                Admin
              </span>
            )}
          </div>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
        <div className="my-1 h-px bg-line" />
        <Link
          viewTransition
          role="menuitem"
          to="/meus-ingressos"
          onClick={() => setOpen(false)}
          className="block rounded-lg px-3 py-2 text-sm text-fg/90 hover:bg-accent/10 hover:text-white"
        >
          Meus ingressos e pedidos
        </Link>
        <Link
          viewTransition
          role="menuitem"
          to="/perfil"
          onClick={() => setOpen(false)}
          className="block rounded-lg px-3 py-2 text-sm text-fg/90 hover:bg-accent/10 hover:text-white"
        >
          Dados da conta
        </Link>
        {user.role === 'admin' && (
          <Link
            viewTransition
            role="menuitem"
            to="/admin"
            onClick={() => setOpen(false)}
            className="mt-0.5 block rounded-lg bg-accent/15 px-3 py-2 text-sm font-medium text-accent hover:bg-accent/25"
          >
            Painel Administrativo
          </Link>
        )}
        <div className="my-1 h-px bg-line" />
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            logout()
            setOpen(false)
          }}
          className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-300 hover:bg-red-500/10"
        >
          Sair da conta
        </button>
      </div>
    </div>
  )
}

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset'

export function AuthDialog() {
  const open = useAccount((s) => s.authOpen)
  const initialMode = useAccount((s) => s.authInitialMode)
  const close = useAccount((s) => s.closeAuth)
  const loginWithCredentials = useAccount((s) => s.loginWithCredentials)
  const registerAccount = useAccount((s) => s.registerAccount)

  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [recoveryEmail, setRecoveryEmail] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const uid = useId()

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) {
      setError(null)
      setInfo(null)
      setLoading(false)
      d.showModal()
    } else if (!open && d.open) {
      d.close()
    }
  }, [open])

  const quickDemoLogin = async (email: string, password: string) => {
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      await loginWithCredentials(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao entrar.')
    } finally {
      setLoading(false)
    }
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setError(null)
    setInfo(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        const email = String(data.get('email') ?? '').trim()
        const password = String(data.get('password') ?? '')
        await loginWithCredentials(email, password)
      } else if (mode === 'signup') {
        const name = String(data.get('name') ?? '').trim()
        const email = String(data.get('email') ?? '').trim()
        const phone = String(data.get('phone') ?? '').trim()
        const password = String(data.get('password') ?? '')
        if (name.length < 2) throw new Error('Informe seu nome completo.')
        if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Digite um e-mail válido.')
        if (password.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
        await registerAccount({ name, email, phone, password })
      } else if (mode === 'forgot') {
        const email = String(data.get('email') ?? '').trim().toLowerCase()
        const res = await cineApi.forgotPassword(email)
        setRecoveryEmail(email)
        setInfo(`${res.message} Código de validação: ${res.demoResetCode}`)
        setMode('reset')
      } else if (mode === 'reset') {
        const code = String(data.get('code') ?? '').trim()
        const newPassword = String(data.get('newPassword') ?? '')
        const res = await cineApi.resetPassword(recoveryEmail, code, newPassword)
        setInfo(res.message)
        setMode('login')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocorreu um erro inesperado.')
    } finally {
      setLoading(false)
    }
  }

  const input =
    'h-11 w-full rounded-xl border border-line bg-elevated/80 px-4 text-[0.95rem] text-fg placeholder:text-subtle outline-none transition focus:border-accent focus:bg-elevated'

  return (
    <dialog
      ref={dialog}
      onClose={close}
      onClick={(e) => e.target === dialog.current && close()}
      aria-labelledby={`${uid}-title`}
      className="m-auto w-[calc(100%-2rem)] max-w-[430px] rounded-3xl border border-line bg-surface p-0 text-fg shadow-[0_40px_120px_-20px_rgba(0,0,0,1)] backdrop:bg-black/80 backdrop:backdrop-blur-md open:animate-[dialog-in_.32s_var(--ease-cinema)]"
    >
      <form onSubmit={submit} className="p-7 sm:p-8" noValidate>
        <div className="flex items-start justify-between">
          <Logo className="text-[0.82rem]" />
          <button
            type="button"
            onClick={close}
            aria-label="Fechar"
            className="-mt-1 -mr-2 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-white/5 hover:text-fg"
          >
            ✕
          </button>
        </div>

        <h2 id={`${uid}-title`} className="headline mt-6 text-3xl">
          {mode === 'login' && 'Acesse sua conta.'}
          {mode === 'signup' && 'Crie sua conta.'}
          {mode === 'forgot' && 'Recuperar senha.'}
          {mode === 'reset' && 'Nova senha.'}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {mode === 'login' && 'Acompanhe seus ingressos, histórico e reservas em tempo real.'}
          {mode === 'signup' && 'Cadastre-se para comprar ingressos e salvar seus bilhetes digitais.'}
          {mode === 'forgot' && 'Informe o e-mail cadastrado para gerar um código de recuperação.'}
          {mode === 'reset' && `Digite o código enviado para ${recoveryEmail} e defina sua nova senha.`}
        </p>

        <div className="mt-6 space-y-3">
          {mode === 'signup' && (
            <>
              <input name="name" autoComplete="name" placeholder="Nome completo" aria-label="Nome completo" className={input} required />
              <input name="phone" type="tel" autoComplete="tel" placeholder="Telefone / WhatsApp (opcional)" aria-label="Telefone" className={input} />
            </>
          )}

          {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
            <input name="email" type="email" autoComplete="email" placeholder="E-mail" aria-label="E-mail" className={input} required />
          )}

          {(mode === 'login' || mode === 'signup') && (
            <input
              name="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Senha (mínimo 6 caracteres)"
              aria-label="Senha"
              className={input}
              required
            />
          )}

          {mode === 'reset' && (
            <>
              <input name="code" placeholder="Código de 6 dígitos" aria-label="Código de recuperação" className={input} required />
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Nova senha (mínimo 6 caracteres)"
                aria-label="Nova senha"
                className={input}
                required
              />
            </>
          )}
        </div>

        {mode === 'login' && import.meta.env.VITE_ENABLE_DEMO !== 'false' && (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setError(null)
                setInfo(null)
                setMode('forgot')
              }}
              className="text-xs text-accent hover:underline"
            >
              Esqueci minha senha
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        {info && (
          <p role="status" className="mt-3 rounded-xl border border-accent/35 bg-accent/10 px-3.5 py-2 text-xs text-accent-soft">
            {info}
          </p>
        )}

        <Button type="submit" variant="accent" className="mt-5 w-full" disabled={loading}>
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/25 border-t-white" />
          ) : mode === 'login' ? (
            'Entrar'
          ) : mode === 'signup' ? (
            'Criar conta'
          ) : mode === 'forgot' ? (
            'Gerar código de recuperação'
          ) : (
            'Redefinir senha'
          )}
        </Button>

        {mode === 'login' && (
          <div className="mt-5 rounded-2xl border border-line bg-elevated/50 p-3.5">
            <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-muted">Acesso rápido de demonstração</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => quickDemoLogin('cliente@cineteste.com.br', 'cliente123')}
                className="rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg transition hover:border-accent/60 hover:text-accent"
              >
                Cliente Demo
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => quickDemoLogin('admin@cineteste.com.br', 'admin123')}
                className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-semibold text-accent transition hover:bg-accent/20"
              >
                Admin Demo
              </button>
            </div>
          </div>
        )}

        <p className="mt-5 text-center text-sm text-muted">
          {mode === 'login' ? 'Ainda não tem conta? ' : 'Voltar para '}
          <button
            type="button"
            onClick={() => {
              setError(null)
              setInfo(null)
              setMode(mode === 'login' ? 'signup' : 'login')
            }}
            className="font-medium text-accent hover:underline"
          >
            {mode === 'login' ? 'Criar conta agora' : 'Login'}
          </button>
        </p>
      </form>
    </dialog>
  )
}
