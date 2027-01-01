import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import BrandWordmark from '../components/BrandWordmark'
import LegalFooter from '../components/LegalFooter'
import StaffJoinFlyer from '../components/StaffJoinFlyer'
import {
  FOUNDING_PLAN_LABEL,
  STANDARD_PLAN_LABEL,
  planFromQuery,
  planLabel,
  stripeUrlForPlan,
  type CheckoutPlan,
} from '../lib/checkout'
import {
  LEAD_FAILURE_MESSAGE,
  buildOnboardingMailto,
  leadSubmitErrorMessage,
  submitOnboarding,
} from '../lib/leads'
import {
  DEFAULT_FLOOR_MINIMUMS,
  PA_STATE_LABEL,
  US_STATES,
  agencyJoinUrlForCode,
  emptyOnboardingDraft,
  generateAgencyCode,
  generateJoinCode,
  joinUrlForCode,
  summarizeScheduleUpload,
  templateScheduleSummary,
  validateFacilityStep,
  type FloorMinimums,
  type OnboardingDraft,
} from '../lib/onboarding'
import { PA_CNA_RATIO, PA_LPN_RATIO, PA_RN_RATIO } from '../lib/paRatios'
import { PA_PPD_MINIMUM } from '../lib/staffing'

const STEPS = [
  { id: 1, label: 'Facility & Plan' },
  { id: 2, label: 'Ratios & Minimums' },
  { id: 3, label: 'Master Schedule' },
  { id: 4, label: 'Invite & QR Flyer' },
] as const

export default function OnboardingPage() {
  const [params] = useSearchParams()
  const initialPlan = planFromQuery(params.get('plan'))
  const initialInterval = params.get('interval') === 'annual' || params.get('interval') === 'year' ? 'year' : 'month'
  const [step, setStep] = useState(1)
  const [draft, setDraft] = useState<OnboardingDraft>(() => emptyOnboardingDraft(initialPlan === 'founding' ? 'standard' : initialPlan))
  const [errors, setErrors] = useState<string[]>([])
  const [reading, setReading] = useState(false)
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
  const [submitError, setSubmitError] = useState(LEAD_FAILURE_MESSAGE)
  const [mailto, setMailto] = useState('')
  const [checkoutEnabled, setCheckoutEnabled] = useState(false)
  const [interval, setInterval] = useState<'month' | 'year'>(initialInterval)
  const [agencySync, setAgencySync] = useState(false)
  const [password, setPassword] = useState('')
  const [foundingCode, setFoundingCode] = useState('')
  const [foundingUnlocked, setFoundingUnlocked] = useState(false)

  const joinUrl = useMemo(() => joinUrlForCode(draft.joinCode || 'BSE-0000'), [draft.joinCode])
  const agencyJoinUrl = useMemo(
    () => agencyJoinUrlForCode(draft.agencyJoinCode || 'BSE-A000'),
    [draft.agencyJoinCode],
  )
  const stripeUrl = stripeUrlForPlan(draft.plan)

  useEffect(() => {
    void apiFetch<{ checkoutEnabled: boolean }>('/api/billing/config')
      .then((config) => setCheckoutEnabled(Boolean(config.checkoutEnabled)))
      .catch(() => setCheckoutEnabled(false))
  }, [])

  function update<K extends keyof OnboardingDraft>(field: K, value: OnboardingDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function updateMinimum<K extends keyof FloorMinimums>(field: K, value: number) {
    setDraft((current) => ({ ...current, minimums: { ...current.minimums, [field]: value } }))
  }

  function goNext() {
    if (step === 1) {
      const nextErrors = validateFacilityStep(draft)
      if (checkoutEnabled && password.length < 8) nextErrors.push('Create a password of at least 8 characters.')
      if (draft.plan === 'founding' && !foundingUnlocked) nextErrors.push('Enter a valid founding invitation code.')
      setErrors(nextErrors)
      if (nextErrors.length > 0) return
    }
    if (step === 3 && !draft.scheduleMode) {
      setErrors(['Upload a master schedule or start fresh with the ready-made template.'])
      return
    }
    setErrors([])
    if (step === 3) {
      setDraft((current) => ({
        ...current,
        joinCode: current.joinCode || generateJoinCode(),
        agencyJoinCode: current.agencyJoinCode || generateAgencyCode(),
      }))
    }
    setStep((current) => Math.min(4, current + 1))
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    setReading(true)
    setErrors([])
    try {
      const summary = await summarizeScheduleUpload(file)
      setDraft((current) => ({
        ...current,
        scheduleMode: 'upload',
        scheduleLabel: summary.label,
        scheduleSummary: summary.summary,
      }))
      if (summary.error) setErrors([summary.error])
    } finally {
      setReading(false)
    }
  }

  function startFresh() {
    const summary = templateScheduleSummary()
    setDraft((current) => ({
      ...current,
      scheduleMode: 'template',
      scheduleLabel: summary.label,
      scheduleSummary: summary.summary,
    }))
    setErrors([])
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const joinCode = draft.joinCode || generateJoinCode()
    const agencyJoinCode = draft.agencyJoinCode || generateAgencyCode()
    if (!draft.joinCode || !draft.agencyJoinCode) {
      setDraft((current) => ({
        ...current,
        joinCode: current.joinCode || joinCode,
        agencyJoinCode: current.agencyJoinCode || agencyJoinCode,
      }))
    }
    const payload = {
      facilityName: draft.facilityName,
      state: draft.state,
      census: draft.census,
      floors: draft.floors,
      contactName: draft.contactName,
      workEmail: draft.workEmail,
      plan: planLabel(draft.plan),
      minimums: [
        `House RN ${draft.minimums.houseRn}`,
        `LPN/unit day ${draft.minimums.lpnsPerUnitDay}`,
        `LPN/unit night ${draft.minimums.lpnsPerUnitNight}`,
        `CNA/unit day ${draft.minimums.cnasPerUnitDay}`,
        `CNA/unit night ${draft.minimums.cnasPerUnitNight}`,
        `Night LPN hours ${draft.minimums.nightLpnHours}`,
      ].join('; '),
      schedule: `${draft.scheduleLabel} — ${draft.scheduleSummary}`,
      joinCode,
      joinUrl: joinUrlForCode(joinCode),
      agencyJoinCode,
      agencyJoinUrl: agencyJoinUrlForCode(agencyJoinCode),
    }
    setStatus('sending')
    try {
      if (checkoutEnabled) {
        if (password.length < 8) throw new Error('Create a password of at least 8 characters.')
        if (draft.plan === 'founding' && !foundingUnlocked) {
          throw new Error('Founding Facilities are available by invitation only.')
        }
        try {
          await apiFetch('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              email: draft.workEmail,
              password,
              name: draft.contactName,
            }),
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : ''
          if (!/already exists/i.test(message)) throw error
        }
        await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: draft.workEmail, password }),
        })
        const created = await apiFetch<{ facility: { id: string } }>('/api/facilities', {
          method: 'POST',
          body: JSON.stringify({
            name: draft.facilityName,
            state: draft.state === PA_STATE_LABEL ? 'PA' : draft.state,
            beds: Number(draft.census) || 0,
            plan: draft.plan,
            interval,
            agencySync: interval === 'month' && agencySync,
            foundingInviteCode: foundingCode,
          }),
        })
        await submitOnboarding(payload).catch(() => undefined)
        const checkout = await apiFetch<{ url: string }>('/api/billing/checkout', {
          method: 'POST',
          body: JSON.stringify({
            facilityId: created.facility.id,
            plan: draft.plan,
            interval,
            agencySync: interval === 'month' && agencySync,
            foundingInviteCode: foundingCode,
          }),
        })
        window.location.assign(checkout.url)
        return
      }
      await submitOnboarding(payload)
      setStatus('success')
      if (stripeUrl) window.location.assign(stripeUrl)
    } catch (error) {
      setMailto(buildOnboardingMailto(payload))
      setSubmitError(error instanceof Error && checkoutEnabled ? error.message : leadSubmitErrorMessage(error))
      setStatus('error')
    }
  }

  return (
    <div className="site-shell onboarding-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link className="brand" to="/" aria-label="Big Shift Energy home">
            <BrandWordmark variant="horizontal" tone="dark" />
          </Link>
          <nav className="nav-links" aria-label="Onboarding">
            <Link className="btn btn-ghost btn-small" to="/demo">
              Live Demo
            </Link>
          </nav>
        </div>
      </header>

      <main id="main" className="wrap onboarding-main">
        <p className="eyebrow">Self-serve setup</p>
        <h1>Stand up the building in four short steps.</h1>
        <p className="hero-copy">
          Facility details, PA ratios, the master schedule, then in-house and agency join codes plus a printable QR flyer.
          No sales call required to start.
        </p>

        <ol className="onboard-steps" aria-label="Onboarding steps">
          {STEPS.map((item) => (
            <li key={item.id} className={step === item.id ? 'is-active' : step > item.id ? 'is-done' : undefined}>
              <span>{item.id}</span>
              {item.label}
            </li>
          ))}
        </ol>

        {errors.length > 0 ? (
          <div className="form-error" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        ) : null}

        {step === 1 ? (
          <section className="panel onboard-panel">
            <h2>Facility &amp; Plan</h2>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="ob-facility">Facility name</label>
                <input
                  id="ob-facility"
                  value={draft.facilityName}
                  onChange={(event) => update('facilityName', event.target.value)}
                />
              </div>
              <div className="field full">
                <label htmlFor="ob-state">State</label>
                <select id="ob-state" value={draft.state} onChange={(event) => update('state', event.target.value)}>
                  {US_STATES.map((state) => (
                    <option key={state}>{state}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ob-census">Current census</label>
                <input
                  id="ob-census"
                  inputMode="numeric"
                  value={draft.census}
                  onChange={(event) => update('census', event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-floors">Floors / units</label>
                <input
                  id="ob-floors"
                  inputMode="numeric"
                  value={draft.floors}
                  onChange={(event) => update('floors', event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-contact">Contact name</label>
                <input
                  id="ob-contact"
                  value={draft.contactName}
                  onChange={(event) => update('contactName', event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-email">Work email</label>
                <input
                  id="ob-email"
                  type="email"
                  value={draft.workEmail}
                  onChange={(event) => update('workEmail', event.target.value)}
                />
              </div>
              {checkoutEnabled ? (
                <div className="field">
                  <label htmlFor="ob-password">Password</label>
                  <input
                    id="ob-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
              ) : null}
            </div>
            <p className="muted" data-testid="billing-interval">
              {interval === 'year'
                ? 'Billing interval: annual. Standard is $1,990/year for the first building, with a 14-day free trial and a card required. Add-ons on annual billing are arranged by inquiry at shannon@bigshiftenergy.app.'
                : 'Billing interval: monthly. Standard is $199/month for the first building, with a 14-day free trial and a card required.'}
            </p>
            {draft.plan === 'standard' ? (
              <div className="plan-pick">
                <button
                  className={`plan-card${interval === 'month' ? ' is-selected' : ''}`}
                  type="button"
                  data-testid="interval-month"
                  onClick={() => setInterval('month')}
                >
                  <strong>Monthly</strong>
                  <span>$199/month</span>
                </button>
                <button
                  className={`plan-card${interval === 'year' ? ' is-selected' : ''}`}
                  type="button"
                  data-testid="interval-year"
                  onClick={() => {
                    setInterval('year')
                    setAgencySync(false)
                  }}
                >
                  <strong>Annual</strong>
                  <span>$1,990/year</span>
                </button>
              </div>
            ) : null}
            {draft.plan === 'standard' && interval === 'month' ? (
              <label className="field full">
                <input
                  type="checkbox"
                  checked={agencySync}
                  onChange={(event) => setAgencySync(event.target.checked)}
                />{' '}
                Add the AI Staffing Assistant for $99/month per building
              </label>
            ) : null}
            {draft.plan === 'standard' && interval === 'year' ? (
              <p className="muted">
                The AI Staffing Assistant and other annual add-ons stay on the inquiry form at shannon@bigshiftenergy.app.
              </p>
            ) : null}
            <div className="field full">
              <label htmlFor="ob-founding-code">Founding invitation code</label>
              <input
                id="ob-founding-code"
                value={foundingCode}
                onChange={(event) => {
                  setFoundingCode(event.target.value)
                  setFoundingUnlocked(false)
                  if (draft.plan === 'founding') update('plan', 'standard')
                }}
              />
              <button
                className="btn btn-ghost btn-small"
                type="button"
                onClick={() => {
                  void apiFetch('/api/billing/founding-invite', {
                    method: 'POST',
                    body: JSON.stringify({ code: foundingCode }),
                  })
                    .then(() => {
                      setFoundingUnlocked(true)
                      update('plan', 'founding')
                      setErrors([])
                    })
                    .catch(() => {
                      setFoundingUnlocked(false)
                      update('plan', 'standard')
                      setErrors(['That founding invitation code is not valid.'])
                    })
                }}
              >
                Check invitation code
              </button>
            </div>
            <div className="plan-pick">
              <PlanCard
                plan="standard"
                selected={draft.plan === 'standard'}
                title="Standard"
                body={STANDARD_PLAN_LABEL}
                onSelect={() => update('plan', 'standard')}
              />
              {foundingUnlocked ? (
                <PlanCard
                  plan="founding"
                  selected={draft.plan === 'founding'}
                  title="Founding Facilities"
                  body={FOUNDING_PLAN_LABEL}
                  onSelect={() => update('plan', 'founding')}
                />
              ) : null}
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section className="panel onboard-panel">
            <h2>Ratios &amp; Floor Minimums</h2>
            <p className="muted">
              {draft.state === PA_STATE_LABEL
                ? 'Pennsylvania 28 Pa. Code § 211.12 ratios are preloaded. Building floor minimums stay editable.'
                : 'Custom or other-state buildings can edit the floor minimums below. PA ratio labels stay visible as the default reference.'}
            </p>
            <div className="ratio-preload" data-testid="pa-ratio-preload">
              <div>
                <span>RN</span>
                <strong>1:{PA_RN_RATIO}</strong>
              </div>
              <div>
                <span>LPN</span>
                <strong>
                  1:{PA_LPN_RATIO['1']} / 1:{PA_LPN_RATIO['2']} / Night 1 per floor + 17h
                </strong>
              </div>
              <div>
                <span>CNA</span>
                <strong>
                  1:{PA_CNA_RATIO['1']} / 1:{PA_CNA_RATIO['2']} / 1:{PA_CNA_RATIO['3']}
                </strong>
              </div>
              <div>
                <span>PPD</span>
                <strong>{PA_PPD_MINIMUM.toFixed(2)} PPD</strong>
              </div>
            </div>
            <div className="form-grid">
              <MinimumField
                id="min-rn"
                label="House RN every shift"
                value={draft.minimums.houseRn}
                onChange={(value) => updateMinimum('houseRn', value)}
              />
              <MinimumField
                id="min-lpn-day"
                label="LPNs per unit · 1st & 2nd"
                value={draft.minimums.lpnsPerUnitDay}
                onChange={(value) => updateMinimum('lpnsPerUnitDay', value)}
              />
              <MinimumField
                id="min-cna-day"
                label="CNAs per unit · 1st & 2nd"
                value={draft.minimums.cnasPerUnitDay}
                onChange={(value) => updateMinimum('cnasPerUnitDay', value)}
              />
              <MinimumField
                id="min-lpn-night"
                label="LPNs per unit · Night"
                value={draft.minimums.lpnsPerUnitNight}
                onChange={(value) => updateMinimum('lpnsPerUnitNight', value)}
              />
              <MinimumField
                id="min-cna-night"
                label="CNAs per unit · Night"
                value={draft.minimums.cnasPerUnitNight}
                onChange={(value) => updateMinimum('cnasPerUnitNight', value)}
              />
              <MinimumField
                id="min-night-hours"
                label="Night LPN hour check"
                value={draft.minimums.nightLpnHours}
                onChange={(value) => updateMinimum('nightLpnHours', value)}
              />
            </div>
            <button
              className="btn btn-ghost btn-small"
              type="button"
              onClick={() => update('minimums', { ...DEFAULT_FLOOR_MINIMUMS })}
            >
              Restore building defaults
            </button>
          </section>
        ) : null}

        {step === 3 ? (
          <section className="panel onboard-panel">
            <h2>Master Schedule</h2>
            <p className="muted">Upload the current rotation, or start from the ready-made 2-week template.</p>
            <div className="schedule-actions">
              <label
                className="dropzone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  void handleFile(event.dataTransfer.files?.[0])
                }}
              >
                <strong>{reading ? 'Reading file…' : 'Upload CSV, XLSX, or PDF'}</strong>
                <span>Parsed and summarized on this device.</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.pdf,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(event) => {
                    void handleFile(event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
              </label>
              <button className="btn btn-primary" type="button" data-testid="start-fresh-template" onClick={startFresh}>
                Start Fresh with Ready-Made Template
              </button>
            </div>
            {draft.scheduleMode ? (
              <div className="confirm-box" data-testid="schedule-summary">
                <strong>{draft.scheduleLabel}</strong>
                <p>{draft.scheduleSummary}</p>
              </div>
            ) : null}
          </section>
        ) : null}

        {step === 4 ? (
          <section className="panel onboard-panel">
            <h2>Invite &amp; QR Flyer</h2>
            <p className="muted">
              Print the breakroom flyer for in-house staff. Agency staff use a separate join link and AGENCY_JOIN_CODE. Admins use /join/admin and ADMIN_JOIN_CODE.
            </p>
            <div className="join-code-pair no-print">
              <article className="invite-card" data-testid="onboarding-staff-code">
                <p className="request-kicker">In-House Staff Join Code</p>
                <p className="staff-flyer-code tabular">{draft.joinCode}</p>
                <p className="invite-url">{joinUrl}</p>
              </article>
              <article className="invite-card" data-testid="onboarding-agency-code">
                <p className="request-kicker">Agency Join Code</p>
                <p className="staff-flyer-code tabular">{draft.agencyJoinCode}</p>
                <p className="invite-url">{agencyJoinUrl}</p>
              </article>
            </div>
            <StaffJoinFlyer facilityName={draft.facilityName} joinCode={draft.joinCode} joinUrl={joinUrl} />
            <div className="form-actions no-print">
              <button className="btn btn-navy" type="button" data-testid="print-flyer" onClick={() => window.print()}>
                Print / Save PDF Flyer
              </button>
            </div>
            {status === 'success' ? (
              <div className="confirm-box no-print" data-testid="onboarding-success">
                <h3>Setup sent. The join code is ready for the floor.</h3>
                <p>
                  We have the onboarding packet for {draft.facilityName.trim()} and will follow up at {draft.workEmail.trim()}.
                </p>
                {stripeUrl ? (
                  <a className="btn btn-primary" href={stripeUrl} data-testid="onboarding-checkout">
                    Continue to checkout
                  </a>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="no-print">
                {status === 'error' ? (
                  <div className="form-error" role="alert">
                    <p>{submitError}</p>
                    <a className="btn btn-navy" href={mailto}>
                      Open email fallback
                    </a>
                  </div>
                ) : null}
                <div className="form-actions">
                  <button
                    className="btn btn-primary"
                    type="submit"
                    disabled={status === 'sending'}
                    data-testid={checkoutEnabled || stripeUrl ? 'onboarding-checkout' : 'onboarding-submit'}
                  >
                    {status === 'sending'
                      ? 'Sending…'
                      : checkoutEnabled || stripeUrl
                        ? 'Submit setup and continue to checkout'
                        : 'Submit facility setup'}
                  </button>
                </div>
              </form>
            )}
          </section>
        ) : null}

        <div className="onboard-nav no-print">
          <button className="btn btn-ghost" type="button" disabled={step === 1} onClick={() => setStep((current) => current - 1)}>
            Back
          </button>
          {step < 4 ? (
            <button className="btn btn-primary" type="button" data-testid="onboarding-next" onClick={goNext}>
              Continue
            </button>
          ) : null}
        </div>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <div className="brand">
            <BrandWordmark variant="horizontal" tone="dark" />
          </div>
          <LegalFooter />
        </div>
      </footer>
    </div>
  )
}

function PlanCard({
  plan,
  selected,
  title,
  body,
  onSelect,
}: {
  plan: CheckoutPlan
  selected: boolean
  title: string
  body: string
  onSelect: () => void
}) {
  return (
    <button
      className={`plan-card${selected ? ' is-selected' : ''}`}
      type="button"
      data-testid={`plan-${plan}`}
      onClick={onSelect}
    >
      <strong>{title}</strong>
      <span>{body}</span>
    </button>
  )
}

function MinimumField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        inputMode="numeric"
        value={String(value)}
        onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))}
      />
    </div>
  )
}
