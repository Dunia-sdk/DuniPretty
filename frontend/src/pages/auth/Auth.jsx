import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../context/StoreContext'
import { Field } from '../../components/ui'

/**
 * Formulaire Login / Signup connecté à l'API Laravel.
 * - Login  : POST /api/login
 * - Signup : POST /api/register  (rôle customer attribué par le backend)
 * - Redirection admin → /admin | customer → /compte
 */
export default function Auth() {
  const { login, register, toast } = useStore()
  const nav = useNavigate()

  const [mode, setMode] = useState('login')
  const [loading, setLoading] = useState(false)
  const [f, setF] = useState({ name: '', email: '', phone: '', pw: '', pwc: '' })
  const [errors, setErrors] = useState({})

  const set = (key) => (e) => setF((prev) => ({ ...prev, [key]: e.target.value }))

  // Validation côté frontend (légère, le backend revalide)
  const validate = () => {
    const x = {}
    if (mode === 'register') {
      if (f.name.trim().length < 2)  x.name = 'Nom requis (min. 2 caractères).'
      if (f.pw !== f.pwc)            x.pwc  = 'Les mots de passe ne correspondent pas.'
      if (f.pw.length < 8)           x.pw   = 'Mot de passe : 8 caractères minimum.'
    }
    if (!/\S+@\S+\.\S+/.test(f.email)) x.email = 'Adresse e-mail invalide.'
    if (!f.pw)                         x.pw    = x.pw ?? 'Mot de passe requis.'
    return x
  }

  const submit = async (ev) => {
    ev.preventDefault()
    const clientErrors = validate()
    if (Object.keys(clientErrors).length) { setErrors(clientErrors); return }
    setErrors({}); setLoading(true)

    try {
      let user
      if (mode === 'login') {
        user = await login(f.email, f.pw)
      } else {
        user = await register(f.name, f.email, f.phone || null, f.pw, f.pwc)
      }
      toast(`Bienvenue, ${user.name} !`)
      // Redirection selon le rôle (backend fait autorité)
      nav(user.role === 'admin' ? '/admin' : '/compte', { replace: true })
    } catch (err) {
      // Erreurs de validation Laravel (422) ou identifiants (422)
      if (err.errors && Object.keys(err.errors).length) {
        const mapped = {}
        Object.entries(err.errors).forEach(([k, v]) => {
          if (k === 'email')    mapped.email = Array.isArray(v) ? v[0] : v
          if (k === 'password') mapped.pw    = Array.isArray(v) ? v[0] : v
          if (k === 'name')     mapped.name  = Array.isArray(v) ? v[0] : v
        })
        setErrors(mapped)
      } else {
        toast(err.message ?? 'Une erreur est survenue.', 'err')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container-x max-w-md py-20">
      <h1 className="mb-2 text-center text-4xl">
        {mode === 'login' ? 'Connexion' : 'Créer un compte'}
      </h1>
      <p className="mb-8 text-center text-xs text-mute">
        {mode === 'login' ? 'Accédez à votre espace DuniPretty.' : 'Rejoignez la communauté DuniPretty.'}
      </p>

      <form onSubmit={submit} noValidate className="space-y-4">
        {mode === 'register' && (
          <>
            <Field label="Nom complet" error={errors.name}>
              <input className="input" value={f.name} onChange={set('name')} autoComplete="name" disabled={loading} />
            </Field>
            <Field label="Téléphone (optionnel)">
              <input className="input" type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" disabled={loading} />
            </Field>
          </>
        )}

        <Field label="E-mail" error={errors.email}>
          <input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" disabled={loading} />
        </Field>

        <Field label="Mot de passe" error={errors.pw}>
          <input className="input" type="password" value={f.pw} onChange={set('pw')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} disabled={loading} />
        </Field>

        {mode === 'register' && (
          <Field label="Confirmer le mot de passe" error={errors.pwc}>
            <input className="input" type="password" value={f.pwc} onChange={set('pwc')} autoComplete="new-password" disabled={loading} />
          </Field>
        )}

        <button className="btn-primary w-full" disabled={loading}>
          {loading ? 'Chargement…' : mode === 'login' ? 'Se connecter' : "S'inscrire"}
        </button>
      </form>

      <button
        className="mt-6 w-full text-sm underline"
        onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErrors({}) }}
        disabled={loading}
      >
        {mode === 'login' ? 'Pas de compte ? Inscription' : 'Déjà inscrite ? Connexion'}
      </button>
    </div>
  )
}
