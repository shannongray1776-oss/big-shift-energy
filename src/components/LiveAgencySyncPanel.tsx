import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { shiftLabel } from '../lib/staffing'
import type { Role, ShiftId } from '../lib/types'
import Modal from './Modal'

interface AgencyConfirmation {
  id: string
  kind: string
  status: string
  workerName: string | null
  credential: string | null
  date: string | null
  shift: string | null
  unit: string | null
  agencyName: string | null
  confidence: number | null
  matchedNeed: boolean
  timeLabel: string | null
}

interface AgencySyncPayload {
  enabled: boolean
  trial: boolean
  address: string | null
  pending: AgencyConfirmation[]
  log: Array<{ id: string; at: string; outcome: string; detail: string | null; subject: string | null }>
}

function formatStamp(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function shiftName(shift: string | null): string {
  if (shift === '1' || shift === '2' || shift === '3') return shiftLabel(shift)
  return shift || 'shift'
}

function cardCopy(item: AgencyConfirmation): string {
  const name = item.workerName || 'an agency worker'
  const credential = item.credential || 'staff'
  const unit = item.unit || 'the unit'
  const when = item.date || 'the selected date'
  if (item.kind === 'cancellation') {
    return `Agency canceled ${name}, ${credential}, for ${unit} ${shiftName(item.shift)} on ${when}. Remove from schedule?`
  }
  return `Agency confirmed ${name}, ${credential}, for ${unit} ${shiftName(item.shift)} on ${when}. Add to schedule?`
}

export default function LiveAgencySyncPanel({
  facilityId,
  canRegenerate,
  onClose,
  onScheduleChanged,
}: {
  facilityId: string
  canRegenerate: boolean
  onClose: () => void
  onScheduleChanged: () => Promise<void>
}) {
  const [data, setData] = useState<AgencySyncPayload | null>(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [editing, setEditing] = useState<AgencyConfirmation | null>(null)
  const [draft, setDraft] = useState({ workerName: '', credential: 'CNA', date: '', shift: '1', unit: '1st Floor' })

  async function reload() {
    const next = await apiFetch<AgencySyncPayload>('/api/agency-sync', {}, facilityId)
    setData(next)
  }

  useEffect(() => {
    let cancelled = false
    void apiFetch<AgencySyncPayload>('/api/agency-sync', {}, facilityId)
      .then((next) => {
        if (!cancelled) setData(next)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load Agency Sync.')
      })
    return () => {
      cancelled = true
    }
  }, [facilityId])

  async function copyAddress() {
    if (!data?.address) return
    await navigator.clipboard.writeText(data.address)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  async function regenerate() {
    setError('')
    try {
      await apiFetch('/api/agency-sync/address/regenerate', { method: 'POST' }, facilityId)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate the address.')
    }
  }

  async function approve(item: AgencyConfirmation, edits?: Record<string, string>) {
    setBusyId(item.id)
    setError('')
    try {
      await apiFetch(
        `/api/agency-sync/confirmations/${item.id}/approve`,
        { method: 'POST', body: JSON.stringify(edits ?? {}) },
        facilityId,
      )
      setEditing(null)
      await onScheduleChanged()
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve that confirmation.')
    } finally {
      setBusyId('')
    }
  }

  async function dismiss(item: AgencyConfirmation) {
    setBusyId(item.id)
    setError('')
    try {
      await apiFetch(`/api/agency-sync/confirmations/${item.id}/dismiss`, { method: 'POST' }, facilityId)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not dismiss that confirmation.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <Modal title="Agency Sync · AI Staffing Assistant" onClose={onClose} wide>
      <div className="agency-sync" data-testid="agency-sync-panel">
        <p className="muted">
          Confirmation and cancellation emails from your agency staffing portals arrive at this building’s private
          address. Nothing is added to the schedule until you approve it.
        </p>
        {error ? <p className="form-error">{error}</p> : null}

        {!data ? (
          <p className="muted">Loading Agency Sync…</p>
        ) : !data.enabled ? (
          <section>
            <h3>Add-on required</h3>
            <p className="muted">
              The AI Staffing Assistant is off for this building. Ask the owner to add it from billing, or request a
              trial.
            </p>
          </section>
        ) : (
          <>
            <section data-testid="agency-inbound-address">
              <h3>This building’s inbound address</h3>
              <p className="agency-address-row">
                <code data-testid="agency-inbound-address-value">{data.address}</code>
                <button className="btn btn-primary btn-small" type="button" data-testid="copy-agency-address" onClick={() => void copyAddress()}>
                  {copied ? 'Copied' : 'Copy address'}
                </button>
                {canRegenerate ? (
                  <button className="btn btn-ghost btn-small" type="button" data-testid="regenerate-agency-address" onClick={() => void regenerate()}>
                    Regenerate
                  </button>
                ) : null}
              </p>
              <ol className="agency-setup-steps">
                <li>Set the agency portal’s confirmation emails to this address, or auto-forward those messages from your inbox.</li>
                <li>Keep using your current agency staffing portals. Big Shift Energy reads the confirmation mail and proposes the schedule change.</li>
                <li>Review each card below. Approve, edit, or dismiss. The live board updates only after you tap Approve.</li>
              </ol>
              {data.trial ? <p className="muted">This building is on an assistant trial.</p> : null}
            </section>

            <section>
              <h3>Pending agency confirmations</h3>
              {data.pending.length === 0 ? (
                <p className="muted">No agency confirmations waiting for review.</p>
              ) : (
                <ul className="agency-confirm-list">
                  {data.pending.map((item) => (
                    <li key={item.id} className="agency-confirm-card" data-testid="agency-confirm-card">
                      <p>{cardCopy(item)}</p>
                      <p className="muted">
                        {item.agencyName ? `${item.agencyName} · ` : ''}
                        {item.matchedNeed ? 'Matches an open NEED' : 'Review before adding'}
                        {item.confidence != null ? ` · confidence ${Math.round(item.confidence * 100)}%` : ''}
                      </p>
                      {editing?.id === item.id ? (
                        <div className="agency-edit-grid">
                          <label>
                            Name
                            <input
                              value={draft.workerName}
                              onChange={(event) => setDraft((current) => ({ ...current, workerName: event.target.value }))}
                            />
                          </label>
                          <label>
                            Credential
                            <select
                              value={draft.credential}
                              onChange={(event) => setDraft((current) => ({ ...current, credential: event.target.value }))}
                            >
                              <option value="RN">RN</option>
                              <option value="LPN">LPN</option>
                              <option value="CNA">CNA</option>
                            </select>
                          </label>
                          <label>
                            Date
                            <input
                              type="date"
                              value={draft.date}
                              onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                            />
                          </label>
                          <label>
                            Shift
                            <select
                              value={draft.shift}
                              onChange={(event) => setDraft((current) => ({ ...current, shift: event.target.value }))}
                            >
                              <option value="1">1st Shift</option>
                              <option value="2">2nd Shift</option>
                              <option value="3">Night Shift</option>
                            </select>
                          </label>
                          <label>
                            Unit
                            <select
                              value={draft.unit}
                              onChange={(event) => setDraft((current) => ({ ...current, unit: event.target.value }))}
                            >
                              <option value="House">House</option>
                              <option value="1st Floor">1st Floor</option>
                              <option value="2nd Floor">2nd Floor</option>
                            </select>
                          </label>
                          <div className="agency-need-actions">
                            <button
                              className="btn btn-primary btn-tiny"
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void approve(item, draft)}
                            >
                              Approve
                            </button>
                            <button className="btn btn-ghost btn-tiny" type="button" onClick={() => setEditing(null)}>
                              Cancel edit
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="agency-need-actions">
                          <button
                            className="btn btn-primary btn-tiny"
                            type="button"
                            data-testid="approve-agency-confirm"
                            disabled={busyId === item.id}
                            onClick={() => void approve(item)}
                          >
                            Approve
                          </button>
                          <button
                            className="btn btn-ghost btn-tiny"
                            type="button"
                            data-testid="edit-agency-confirm"
                            onClick={() => {
                              setEditing(item)
                              setDraft({
                                workerName: item.workerName || '',
                                credential: (item.credential as Role) || 'CNA',
                                date: item.date || '',
                                shift: (item.shift as ShiftId) || '1',
                                unit: item.unit || '1st Floor',
                              })
                            }}
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-ghost btn-tiny"
                            type="button"
                            data-testid="dismiss-agency-confirm"
                            disabled={busyId === item.id}
                            onClick={() => void dismiss(item)}
                          >
                            Dismiss
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        <section>
          <h3>Agency Sync log</h3>
          {!data?.log.length ? (
            <p className="muted">No inbound agency emails recorded for this building yet.</p>
          ) : (
            <ol className="sync-log" data-testid="agency-sync-log">
              {data.log.map((event) => (
                <li key={event.id}>
                  <time dateTime={event.at}>{formatStamp(event.at)}</time>
                  <span>{event.detail || event.subject || event.outcome}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </Modal>
  )
}
