import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import { apiAvailable, apiFetch } from '../lib/api'
import {
  ADMIN_JOIN_CODE,
  AGENCY_JOIN_CODE,
  STAFF_JOIN_CODE,
  isAdminJoinCode,
  isAgencyJoinCode,
  isStaffJoinCode,
  loadJoinCodes,
  normalizeJoinCode,
  type JoinAudience,
} from '../lib/joinCodes'
import { ROLES } from '../lib/staffing'
import type { Role } from '../lib/types'

const AGENCIES = ['AllShifts', 'Eshyft', 'Other agency'] as const

export default function JoinPage({ audience }: { audience: JoinAudience }) {
  const navigate = useNavigate()
  const { code = '' } = useParams()
  const [params] = useSearchParams()
  const stored = loadJoinCodes()
  const preset = normalizeJoinCode(code || params.get('code') || '')
  const expected =
    audience === 'agency' ? stored.agency : audience === 'admin' ? stored.admin : stored.staff
  const [joinCode, setJoinCode] = useState(preset)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('CNA')
  const [agency, setAgency] = useState<(typeof AGENCIES)[number]>('AllShifts')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const isAgency = audience === 'agency'
  const isAdmin = audience === 'admin'
  const title = isAdmin ? 'Admin Sign-Up' : isAgency ? 'Agency Staff Sign-Up' : 'In-House Staff Sign-Up'
  const eyebrow = isAdmin ? 'Admin invite' : isAgency ? 'Agency join' : 'In-house staff join'
  const codeLabel = isAdmin ? 'ADMIN_JOIN_CODE' : isAgency ? 'AGENCY_JOIN_CODE' : 'STAFF_JOIN_CODE'

  const helper = useMemo(() => {
    if (isAdmin) {
      return 'Use the facility admin invite code. This link grants Admin access for Daily Schedule, Accounts, and invite links.'
    }
    if (isAgency) {
      return 'Use the facility agency join code. Agency sign-up is separate from the in-house breakroom flyer.'
    }
    return 'Use the in-house staff join code from the breakroom flyer. Give your name and role to the scheduler after you submit.'
  }, [isAdmin, isAgency])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextCode = normalizeJoinCode(joinCode)
    if (!name.trim()) {
      setError('Enter your name.')
      return
    }
    const live = await apiAvailable()
    if (live) {
      if (!email.trim() || password.length < 8) {
        setError('Enter your email and a password of at least 8 characters.')
        return
      }
      try {
        await apiFetch('/api/join', {
          method: 'POST',
          body: JSON.stringify({
            code: nextCode,
            name: name.trim(),
            email,
            password,
            role: isAdmin ? undefined : role,
            agency: isAgency ? agency : undefined,
          }),
        })
        navigate('/app')
        return
      } catch (err) {
        setError(err instanceof Error ? err.message : `Enter a valid ${codeLabel}.`)
        return
      }
    }
    const valid = isAdmin
      ? isAdminJoinCode(nextCode, stored.admin)
      : isAgency
        ? isAgencyJoinCode(nextCode, stored.agency)
        : isStaffJoinCode(nextCode, stored.staff)
    if (!valid) {
      setError(`Enter a valid ${codeLabel}.`)
      return
    }
    setError('')
    setDone(true)
  }

  return (
    <div className="site-shell join-shell auth-safe">
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link className="brand" to="/">
            <BrandMark size={27} />
            <span>Big Shift Energy</span>
          </Link>
        </div>
      </header>
      <main className="wrap join-main">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="hero-copy">{helper}</p>

        {done ? (
          <section className="panel join-card" data-testid="join-success">
            <h2>You are on the list</h2>
            <p>
              {name.trim()}
              {isAdmin ? ' · Admin' : ` · ${role}`}
              {isAgency ? ` · ${agency}` : isAdmin ? '' : ' · In-house'}
            </p>
            <p className="muted">
              {isAdmin
                ? 'Share this confirmation with the facility owner. Admin access is granted from this invite.'
                : 'Share this confirmation with the scheduler. They will place you on the live board.'}
            </p>
            <p className="staff-flyer-code tabular">{normalizeJoinCode(joinCode)}</p>
          </section>
        ) : (
          <form
            className="panel join-card"
            onSubmit={handleSubmit}
            data-testid={isAdmin ? 'admin-join-form' : isAgency ? 'agency-join-form' : 'staff-join-form'}
          >
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="join-name">Full name</label>
                <input id="join-name" value={name} onChange={(event) => setName(event.target.value)} required />
              </div>
              <div className="field full">
                <label htmlFor="join-email">Email</label>
                <input
                  id="join-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
              <div className="field full">
                <label htmlFor="join-password">Password</label>
                <input
                  id="join-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              {isAdmin ? null : (
                <div className="field">
                  <label htmlFor="join-role">Role</label>
                  <select id="join-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
                    {ROLES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
              )}
              {isAgency ? (
                <div className="field">
                  <label htmlFor="join-agency">Agency</label>
                  <select
                    id="join-agency"
                    value={agency}
                    onChange={(event) => setAgency(event.target.value as (typeof AGENCIES)[number])}
                  >
                    {AGENCIES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div className="field full">
                <label htmlFor="join-code">{codeLabel}</label>
                <input
                  id="join-code"
                  className="tabular"
                  value={joinCode}
                  placeholder={expected || (isAdmin ? ADMIN_JOIN_CODE : isAgency ? AGENCY_JOIN_CODE : STAFF_JOIN_CODE)}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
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
              <button className="btn btn-primary" type="submit">
                {isAdmin ? 'Submit admin sign-up' : isAgency ? 'Submit agency sign-up' : 'Submit in-house sign-up'}
              </button>
            </div>
          </form>
        )}

        <p className="join-switch muted">
          {isAdmin ? (
            <>
              In-house staff should use <Link to="/join">/join</Link>. Agency staff should use{' '}
              <Link to="/join/agency">/join/agency</Link>.
            </>
          ) : isAgency ? (
            <>
              In-house staff should use <Link to="/join">/join</Link> with the facility STAFF_JOIN_CODE.
            </>
          ) : (
            <>
              Agency staff should use <Link to="/join/agency">/join/agency</Link> with the facility AGENCY_JOIN_CODE.
            </>
          )}
        </p>
      </main>
    </div>
  )
}
