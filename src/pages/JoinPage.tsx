import { useMemo, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import {
  AGENCY_JOIN_CODE,
  STAFF_JOIN_CODE,
  isAgencyJoinCode,
  isStaffJoinCode,
  normalizeJoinCode,
  type JoinAudience,
} from '../lib/joinCodes'
import { ROLES } from '../lib/staffing'
import type { Role } from '../lib/types'

const AGENCIES = ['AllShifts', 'Eshyft', 'Other agency'] as const

export default function JoinPage({ audience }: { audience: JoinAudience }) {
  const { code = '' } = useParams()
  const [params] = useSearchParams()
  const preset = normalizeJoinCode(code || params.get('code') || '')
  const expected = audience === 'agency' ? AGENCY_JOIN_CODE : STAFF_JOIN_CODE
  const [joinCode, setJoinCode] = useState(preset)
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('CNA')
  const [agency, setAgency] = useState<(typeof AGENCIES)[number]>('AllShifts')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const isAgency = audience === 'agency'
  const title = isAgency ? 'Agency Staff Sign-Up' : 'In-House Staff Sign-Up'
  const eyebrow = isAgency ? 'Agency join' : 'In-house staff join'
  const codeLabel = isAgency ? 'AGENCY_JOIN_CODE' : 'STAFF_JOIN_CODE'

  const helper = useMemo(() => {
    if (isAgency) {
      return 'Use the facility agency join code. Agency sign-up is separate from the in-house breakroom flyer.'
    }
    return 'Use the in-house staff join code from the breakroom flyer. Give your name and role to the scheduler after you submit.'
  }, [isAgency])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextCode = normalizeJoinCode(joinCode)
    const valid = isAgency ? isAgencyJoinCode(nextCode) : isStaffJoinCode(nextCode)
    if (!name.trim()) {
      setError('Enter your name.')
      return
    }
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
              {name.trim()} · {role}
              {isAgency ? ` · ${agency}` : ' · In-house'}
            </p>
            <p className="muted">
              Share this confirmation with the scheduler. They will place you on the live board.
            </p>
            <p className="staff-flyer-code tabular">{normalizeJoinCode(joinCode)}</p>
          </section>
        ) : (
          <form className="panel join-card" onSubmit={handleSubmit} data-testid={isAgency ? 'agency-join-form' : 'staff-join-form'}>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="join-name">Full name</label>
                <input id="join-name" value={name} onChange={(event) => setName(event.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="join-role">Role</label>
                <select id="join-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
                  {ROLES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>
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
                  placeholder={expected}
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
                {isAgency ? 'Submit agency sign-up' : 'Submit in-house sign-up'}
              </button>
            </div>
          </form>
        )}

        <p className="join-switch muted">
          {isAgency ? (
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
