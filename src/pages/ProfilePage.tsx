import { useState, type FormEvent } from 'react'
import { initials, useAccount } from '../store/account'
import { usePlatform } from '../store/platform'
import { Button, ButtonLink, Section } from '../components/ui'

export default function ProfilePage() {
  const user = useAccount((s) => s.user)
  const openAuth = useAccount((s) => s.openAuth)
  const updateProfile = useAccount((s) => s.updateProfile)
  const cinemas = usePlatform((s) => s.cinemas)
  const setSelectedCinemaId = usePlatform((s) => s.setSelectedCinemaId)

  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [preferredCinemaId, setPreferredCinemaId] = useState(user?.preferredCinemaId ?? 'ct-paulista')
  const [newPassword, setNewPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  if (!user) {
    return (
      <Section className="min-h-[80vh] pt-32 pb-28">
        <p className="eyebrow">Perfil</p>
        <h1 className="headline mt-3 text-4xl sm:text-5xl">Dados da conta.</h1>
        <div className="mt-10 rounded-3xl border border-line bg-surface p-8">
          <p className="text-lg">Entre na sua conta para gerenciar seus dados pessoais e preferências.</p>
          <Button variant="accent" className="mt-6" onClick={() => openAuth('login')}>
            Entrar
          </Button>
        </div>
      </Section>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setSaving(true)
    try {
      await updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        preferredCinemaId,
        ...(newPassword ? { newPassword } : {}),
      })
      setSelectedCinemaId(preferredCinemaId)
      setNewPassword('')
      setSuccess('Dados atualizados com sucesso.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.')
    } finally {
      setSaving(false)
    }
  }

  const input =
    'mt-1.5 h-11 w-full rounded-xl border border-line bg-elevated/80 px-4 text-sm text-fg placeholder:text-subtle outline-none transition focus:border-accent'

  return (
    <Section className="min-h-[82vh] pt-32 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#2563eb] to-[#38bdf8] text-lg font-extrabold text-white">
            {initials(user.name)}
          </span>
          <div>
            <p className="eyebrow">{user.role === 'admin' ? 'Administrador' : 'Cliente CineTeste'}</p>
            <h1 className="headline mt-1 text-3xl sm:text-4xl">{user.name}</h1>
          </div>
        </div>
        <div className="flex gap-3">
          <ButtonLink to="/meus-ingressos" variant="ghost" size="sm">
            Meus ingressos
          </ButtonLink>
          {user.role === 'admin' && (
            <ButtonLink to="/admin" variant="accent" size="sm">
              Painel Admin
            </ButtonLink>
          )}
        </div>
      </div>

      <form onSubmit={(e) => void submit(e)} className="mt-10 max-w-2xl rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <h2 className="text-lg font-bold">Informações pessoais e preferências</h2>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-muted">Nome completo</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className={input} required />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted">E-mail</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} required />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted">Telefone / WhatsApp</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" className={input} />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted">Unidade CineTeste preferida</label>
            <select value={preferredCinemaId} onChange={(e) => setPreferredCinemaId(e.target.value)} className={input}>
              {cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.city}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 border-t border-line pt-6">
          <label className="text-xs font-semibold text-muted">Alterar senha (deixe em branco para manter a atual)</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Nova senha (mínimo 6 caracteres)"
            className={input}
          />
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mt-5 rounded-xl border border-accent/35 bg-accent/10 px-4 py-2.5 text-xs text-accent-soft">
            {success}
          </p>
        )}

        <div className="mt-6 flex justify-end">
          <Button type="submit" variant="accent" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        </div>
      </form>
    </Section>
  )
}
