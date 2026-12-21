import { useMemo, useState, type FormEvent } from 'react'
import Modal from './Modal'
import { DEMO_FLOAT_POOL } from '../data/sample'
import { shiftLabel } from '../lib/staffing'
import type { Assignment, CoverageTag, NeedSlot } from '../lib/types'

const TAGS: CoverageTag[] = ['Regular', 'Float', 'PRN', 'Agency']

export default function FillShiftModal({
  slot,
  assignments,
  onClose,
  onSave,
}: {
  slot: NeedSlot
  assignments: Assignment[]
  onClose: () => void
  onSave: (input: { name: string; tag: CoverageTag }) => void
}) {
  const [picked, setPicked] = useState('')
  const [customName, setCustomName] = useState('')
  const [customTag, setCustomTag] = useState<CoverageTag>('Regular')

  const busy = useMemo(() => {
    const names = new Set<string>()
    for (const assignment of assignments) {
      if (assignment.date !== slot.date || assignment.shift !== slot.shift) continue
      if (assignment.calledOff || assignment.canceled) continue
      names.add(assignment.name.trim().toLowerCase())
    }
    return names
  }, [assignments, slot.date, slot.shift])

  const chosenName = customName.trim() || picked
  const chosenTag: CoverageTag = customName.trim()
    ? customTag
    : (DEMO_FLOAT_POOL.find((person) => person.name === picked)?.tag ?? 'Regular')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!chosenName) return
    onSave({ name: chosenName, tag: chosenTag })
  }

  return (
    <Modal title={`Fill ${slot.role} · ${slot.timeLabel}`} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="fill-summary" aria-label="Shift to fill">
          <span>{slot.floor}</span>
          <span>{slot.role}</span>
          <span>{shiftLabel(slot.shift)}</span>
          <span>
            {slot.timeLabel} · {slot.hours.toFixed(1)}h
          </span>
        </div>
        <p className="muted fill-lead">Pick a demo float, PRN, or agency nurse, or type a name.</p>
        <div className="float-grid">
          {DEMO_FLOAT_POOL.map((person) => {
            const unavailable = busy.has(person.name.toLowerCase())
            const selected = !customName.trim() && picked === person.name
            return (
              <button
                key={person.name}
                className={`float-card${selected ? ' selected' : ''}`}
                type="button"
                disabled={unavailable}
                onClick={() => {
                  setPicked(person.name)
                  setCustomName('')
                  setCustomTag(person.tag)
                }}
              >
                <strong>{person.name}</strong>
                <span className={`pill ${person.tag === 'Agency' ? 'pill-agency' : 'pill-regular'}`}>{person.tag}</span>
                {unavailable ? <small>Already on this shift</small> : null}
              </button>
            )
          })}
        </div>
        <div className="form-grid" style={{ marginTop: 14 }}>
          <div className="field">
            <label htmlFor="fill-name">Or type a name</label>
            <input
              id="fill-name"
              value={customName}
              placeholder="Type a demo name"
              onChange={(event) => setCustomName(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="fill-tag">Coverage</label>
            <select
              id="fill-tag"
              value={customName.trim() ? customTag : chosenTag}
              onChange={(event) => setCustomTag(event.target.value as CoverageTag)}
              disabled={!customName.trim()}
            >
              {TAGS.map((tag) => (
                <option key={tag}>{tag}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={!chosenName}>
            Fill {slot.timeLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
