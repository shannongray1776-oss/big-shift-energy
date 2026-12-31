import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { apiFetch, type SessionPayload } from '../lib/api'
import type { Announcement } from '../lib/announcements'
import type { StoredJoinCodes } from '../lib/joinCodes'
import type { ChatMessage, DemoState, DemoView } from '../lib/types'
import DemoPage from './DemoPage'

interface SnapshotPayload {
  facility: {
    id: string
    name: string
    state: string
    rulesMode: 'pa' | 'custom'
    beds: number
    billingStatus: string
  }
  state: DemoState
  announcements: Announcement[]
  chat: ChatMessage[]
  inviteCodes: StoredJoinCodes
  workspace?: Record<string, unknown>
}

function viewForRole(role: SessionPayload['facilities'][number]['role']): DemoView {
  if (role === 'owner_admin') return 'admin'
  if (role === 'scheduler') return 'supervisor'
  if (role === 'agency') return 'agency'
  return 'inhouse'
}

export default function AppPage() {
  const [session, setSession] = useState<SessionPayload | null>(null)
  const [snapshot, setSnapshot] = useState<SnapshotPayload | null>(null)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)

  async function load(facilityId?: string | null) {
    const me = await apiFetch<SessionPayload>('/api/auth/me')
    const current = facilityId || me.currentFacilityId || me.facilities[0]?.id || null
    setSession({ ...me, currentFacilityId: current })
    if (!current) {
      setSnapshot(null)
      return
    }
    const next = await apiFetch<SnapshotPayload>('/api/snapshot', {}, current)
    setSnapshot(next)
  }

  useEffect(() => {
    load()
      .catch(() => setSession(null))
      .finally(() => setReady(true))
  }, [])

  if (!ready) {
    return (
      <div className="site-shell join-shell auth-safe">
        <main className="wrap join-main">
          <p>Loading your building…</p>
        </main>
      </div>
    )
  }

  if (!session) return <Navigate to="/login" replace />

  const membership = session.facilities.find((item) => item.id === session.currentFacilityId) ?? session.facilities[0]

  if (!membership || !snapshot) {
    return (
      <div className="site-shell join-shell auth-safe">
        <main className="wrap join-main">
          <h1>No building yet</h1>
          <p>Ask the building owner for an invite link, or finish facility setup when signup opens.</p>
          {error ? <p className="form-error">{error}</p> : null}
        </main>
      </div>
    )
  }

  return (
    <DemoPage
      mode="live"
      live={{
        facilityId: membership.id,
        facilityName: snapshot.facility.name,
        beds: snapshot.facility.beds || 96,
        view: viewForRole(membership.role),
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
        onSignOut: async () => {
          await apiFetch('/api/auth/logout', { method: 'POST' })
          window.location.assign('/login')
        },
        persist: async (payload) => {
          await apiFetch('/api/snapshot', { method: 'PUT', body: JSON.stringify(payload) }, membership.id)
        },
      }}
    />
  )
}
