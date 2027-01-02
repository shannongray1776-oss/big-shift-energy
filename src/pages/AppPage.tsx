import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import BrandWordmark from '../components/BrandWordmark'
import ComingSoon from '../components/ComingSoon'
import {
  demoViewForAppView,
  readStoredView,
  storeView,
  type AppView,
} from '../lib/accessViews'
import { ApiError, apiAvailable, apiFetch, setApiView, type SessionPayload } from '../lib/api'
import type { Announcement } from '../lib/announcements'
import type { StoredJoinCodes } from '../lib/joinCodes'
import type { ChatMessage, DemoState, DemoView } from '../lib/types'
import DemoPage from './DemoPage'
import AndroidBillingNotice from '../components/AndroidBillingNotice'
import { shouldHidePurchaseUi } from '../lib/androidApp'

interface SnapshotPayload {
  facility: {
    id: string
    name: string
    state: string
    rulesMode: 'pa' | 'custom'
    beds: number
    billingStatus: string
    customMinimums?: Record<string, unknown>
  }
  state: DemoState
  announcements: Announcement[]
  chat: ChatMessage[]
  inviteCodes: StoredJoinCodes
  workspace?: Record<string, unknown>
}

function viewForRole(role: SessionPayload['facilities'][number]['role'], facilityId: string): DemoView {
  return demoViewForAppView(readStoredView(facilityId, role))
}

export default function AppPage() {
  const [session, setSession] = useState<SessionPayload | null>(null)
  const [snapshot, setSnapshot] = useState<SnapshotPayload | null>(null)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [offline, setOffline] = useState(false)
  const [syncNonce, setSyncNonce] = useState(0)
  const [apiReady, setApiReady] = useState<boolean | null>(null)
  const [billingRequired, setBillingRequired] = useState(false)
  const [appView, setAppViewState] = useState<AppView>('staff')

  async function load(facilityId?: string | null, viewOverride?: AppView) {
    const me = await apiFetch<SessionPayload>('/api/auth/me')
    const current = facilityId || me.currentFacilityId || me.facilities[0]?.id || null
    setSession({ ...me, currentFacilityId: current })
    if (!current) {
      setSnapshot(null)
      return
    }
    const membership = me.facilities.find((item) => item.id === current) ?? me.facilities[0]
    const nextView = viewOverride ?? readStoredView(current, membership?.role)
    setApiView(nextView)
    setAppViewState(nextView)
    try {
      const next = await apiFetch<SnapshotPayload>('/api/snapshot', {}, current)
      setBillingRequired(false)
      setSnapshot(next)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 402 || err.billingRequired)) {
        setBillingRequired(true)
        setSnapshot(null)
        return
      }
      throw err
    }
  }

  useEffect(() => {
    void apiAvailable().then((available) => {
      setApiReady(available)
      if (!available) {
        setReady(true)
        return
      }
      load()
        .catch(() => setSession(null))
        .finally(() => setReady(true))
    })
  }, [])

  useEffect(() => {
    if (!session?.currentFacilityId) return
    const timer = window.setInterval(() => {
      load(session.currentFacilityId)
        .then(() => {
          setOffline((wasOffline) => {
            if (wasOffline) setSyncNonce((value) => value + 1)
            return false
          })
        })
        .catch(() => setOffline(true))
    }, 10000)
    return () => window.clearInterval(timer)
  }, [session?.currentFacilityId, appView])

  if (!ready || apiReady === null) {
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
          <p>Loading your building…</p>
        </main>
      </div>
    )
  }

  if (!apiReady) return <ComingSoon />

  if (!session) return <Navigate to="/login" replace />

  if (billingRequired) return shouldHidePurchaseUi() ? <AndroidBillingNotice /> : <Navigate to="/billing" replace />

  const membership = session.facilities.find((item) => item.id === session.currentFacilityId) ?? session.facilities[0]

  if (!membership || !snapshot) {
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
          <h1>No building yet</h1>
          <p>Ask the building owner for an invite link, or finish facility setup when signup opens.</p>
          {error ? <p className="form-error">{error}</p> : null}
        </main>
      </div>
    )
  }

  return (
    <>
      {offline ? (
        <div className="preview-banner" data-testid="reconnect-banner">
          Connection lost. Reconnecting to this building…
        </div>
      ) : null}
    <DemoPage
      key={`${membership.id}-${appView}-${syncNonce}`}
      mode="live"
      live={{
        facilityId: membership.id,
        facilityName: snapshot.facility.name,
        beds: snapshot.facility.beds || 96,
        rulesMode: snapshot.facility.rulesMode,
        customMinimums: snapshot.facility.customMinimums,
        userName: session.user.name,
        staffRole: membership.staff_role === 'RN' || membership.staff_role === 'LPN' || membership.staff_role === 'CNA' ? membership.staff_role : undefined,
        view: viewForRole(membership.role, membership.id),
        membershipRole: membership.role,
        views: membership.views ?? [],
        appView,
        facilities: session.facilities.map((item) => ({ id: item.id, name: item.name })),
        initialState: snapshot.state,
        initialAnnouncements: snapshot.announcements,
        initialChat: snapshot.chat,
        initialJoinCodes: snapshot.inviteCodes,
        initialWorkspace: snapshot.workspace ?? {},
        onSwitchFacility: async (id) => {
          try {
            await apiFetch('/api/session/facility', { method: 'POST', body: JSON.stringify({ facilityId: id }) })
            await load(id)
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not switch buildings.')
          }
        },
        onSwitchView: async (next) => {
          storeView(membership.id, next)
          setApiView(next)
          setAppViewState(next)
          await load(membership.id, next)
        },
        onSignOut: async () => {
          await apiFetch('/api/auth/logout', { method: 'POST' })
          window.location.assign('/login')
        },
        onRefresh: async () => {
          await load(membership.id)
        },
        persist: async (payload) => {
          setApiView(appView)
          await apiFetch('/api/snapshot', { method: 'PUT', body: JSON.stringify(payload) }, membership.id)
        },
      }}
    />
    </>
  )
}
