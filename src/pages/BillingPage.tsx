import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import BrandWordmark from '../components/BrandWordmark'
import ComingSoon from '../components/ComingSoon'
import { apiAvailable, apiFetch, type SessionPayload } from '../lib/api'

interface BillingPayload {
  facilityId: string
  facilityName: string
  status: string
  plan: string
  interval: string | null
  agencySync: boolean
  trialEnd: string | null
  currentPeriodEnd: string | null
  checkoutEnabled: boolean
  canOpenPortal: boolean
  accessAllowed: boolean
}

function formatWhen(value: string | null): string {
  if (!value) return 'Not set yet'
  return new Date(value).toLocaleString()
}

export default function BillingPage() {
  const [session, setSession] = useState<SessionPayload | null>(null)
  const [billing, setBilling] = useState<BillingPayload | null>(null)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [apiReady, setApiReady] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void apiAvailable().then(async (available) => {
      setApiReady(available)
      if (!available) {
        setReady(true)
        return
      }
      try {
        const me = await apiFetch<SessionPayload>('/api/auth/me')
        setSession(me)
        const facilityId = me.currentFacilityId || me.facilities[0]?.id
        if (facilityId) {
          setBilling(await apiFetch<BillingPayload>('/api/billing', {}, facilityId))
        }
      } catch {
        setSession(null)
      } finally {
        setReady(true)
      }
    })
  }, [])

  async function openPortal() {
    if (!billing) return
    setBusy(true)
    setError('')
    try {
      const portal = await apiFetch<{ url: string }>(
        '/api/billing/portal',
        { method: 'POST', body: JSON.stringify({ facilityId: billing.facilityId }) },
        billing.facilityId,
      )
      window.location.assign(portal.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open billing management.')
      setBusy(false)
    }
  }

  if (!ready || apiReady === null) {
    return (
      <div className="site-shell join-shell auth-safe">
        <main className="wrap join-main">
          <p>Loading billing…</p>
        </main>
      </div>
    )
  }
  if (!apiReady) return <ComingSoon />
  if (!session) return <Navigate to="/login" replace />

  const membership = session.facilities.find((item) => item.id === session.currentFacilityId) ?? session.facilities[0]
  const blocked = billing ? !billing.accessAllowed : false

  return (
    <div className="site-shell join-shell auth-safe">
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link className="brand" to="/" aria-label="Big Shift Energy home">
            <BrandWordmark variant="horizontal" tone="dark" />
          </Link>
        </div>
      </header>
      <main className="wrap join-main">
        <p className="eyebrow">Billing</p>
        <h1>{blocked ? 'Update billing to keep using this building.' : 'Manage this building’s subscription.'}</h1>
        {blocked ? (
          <p>
            This building’s subscription needs attention. Update the card, review invoices, or restart the subscription,
            then return to the staffing workspace.
          </p>
        ) : (
          <p>Owners can update the card, download invoices, or cancel from the Stripe customer portal.</p>
        )}
        {membership?.role !== 'owner_admin' ? (
          <p>Ask the building owner to update billing.</p>
        ) : billing ? (
          <section className="panel">
            <p>
              <strong>{billing.facilityName}</strong>
            </p>
            <p>Status: {billing.status}</p>
            <p>Plan: {billing.plan === 'founding' ? 'Founding Facilities' : 'Standard'}</p>
            <p>Interval: {billing.interval === 'year' ? 'Annual' : 'Monthly'}</p>
            <p>AI Staffing Assistant: {billing.agencySync ? 'On' : 'Off'}</p>
            <p>Trial ends: {formatWhen(billing.trialEnd)}</p>
            <p>Current period ends: {formatWhen(billing.currentPeriodEnd)}</p>
            {error ? <p className="form-error">{error}</p> : null}
            <div className="form-actions">
              {billing.canOpenPortal ? (
                <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void openPortal()}>
                  {busy ? 'Opening…' : 'Manage billing'}
                </button>
              ) : (
                <p className="muted">Billing management opens after checkout is complete.</p>
              )}
              {billing.accessAllowed ? (
                <Link className="btn btn-ghost" to="/app">
                  Back to the building
                </Link>
              ) : null}
            </div>
          </section>
        ) : (
          <p>No building is selected yet.</p>
        )}
      </main>
    </div>
  )
}
