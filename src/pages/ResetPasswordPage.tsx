import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import { apiFetch } from '../lib/api'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the password.')
    }
  }

  return (
    <div className="site-shell join-shell auth-safe">
      <header className="site-header">
        <div className="wrap site-header-inner">
          <span className="brand">
            <BrandMark size={27} />
            <span>Big Shift Energy</span>
          </span>
        </div>
      </header>
      <main className="wrap join-main">
        <p className="eyebrow">Account help</p>
        <h1>Choose a new password</h1>
        {done ? (
          <section className="panel join-card">
            <p>Your password is updated. Sign in with the new password.</p>
            <p>
              <Link to="/login">Sign in</Link>
            </p>
          </section>
        ) : (
          <form className="panel join-card" onSubmit={handleSubmit}>
            <div className="field full">
              <label htmlFor="reset-password">New password</label>
              <input
                id="reset-password"
                type="password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : null}
            <div className="form-actions">
              <button className="btn btn-primary" type="submit">
                Save password
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}
