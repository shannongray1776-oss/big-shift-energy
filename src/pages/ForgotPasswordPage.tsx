import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import { apiFetch } from '../lib/api'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send a reset email.')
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
        <h1>Forgot password</h1>
        {done ? (
          <section className="panel join-card">
            <p>If that email has an account, a reset link is on the way.</p>
            <p className="muted">
              <Link to="/login">Back to sign in</Link>
            </p>
          </section>
        ) : (
          <form className="panel join-card" onSubmit={handleSubmit}>
            <div className="field full">
              <label htmlFor="forgot-email">Email</label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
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
                Send reset link
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}
