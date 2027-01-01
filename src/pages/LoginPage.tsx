import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BrandWordmark from '../components/BrandWordmark'
import ComingSoon from '../components/ComingSoon'
import { apiAvailable, apiFetch, type SessionPayload } from '../lib/api'

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [apiReady, setApiReady] = useState<boolean | null>(null)

  useEffect(() => {
    void apiAvailable().then(setApiReady)
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await apiFetch<SessionPayload>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      navigate('/app')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  if (apiReady === false) return <ComingSoon />

  if (apiReady === null) {
    return (
      <div className="site-shell join-shell auth-safe">
        <header className="site-header">
          <div className="wrap site-header-inner">
            <span className="brand">
              <BrandWordmark variant="horizontal" tone="dark" />
            </span>
          </div>
        </header>
        <main className="wrap join-main">
          <p>Loading sign-in…</p>
        </main>
      </div>
    )
  }

  return (
    <div className="site-shell join-shell auth-safe">
      <header className="site-header">
        <div className="wrap site-header-inner">
          <span className="brand">
            <BrandWordmark variant="horizontal" tone="dark" />
          </span>
        </div>
      </header>
      <main className="wrap join-main">
        <p className="eyebrow">Building sign-in</p>
        <h1>Sign in</h1>
        <p className="hero-copy">Use the email and password for your building account.</p>
        <form className="panel join-card" onSubmit={handleSubmit} data-testid="login-form">
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
          </div>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="form-actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </div>
        </form>
        <p className="join-switch muted">
          <Link to="/forgot-password">Forgot password</Link>
        </p>
      </main>
    </div>
  )
}
