import { useEffect, useRef, useState } from 'react'
import { FACILITY_NAME, FULL_SHIFT_HOURS, SHIFTS, shiftLabel } from '../lib/staffing'
import { datesInRange, ptoAmendmentLabel } from '../lib/pto'
import type { PtoRequest } from '../lib/types'

function noteText(value?: string) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (!text) return 'None'
  return text.length > 220 ? `${text.slice(0, 219).trim()}…` : text
}

function statusStamp(status: PtoRequest['status']) {
  if (status === 'declined') return 'DENIED'
  if (status === 'pending') return 'PENDING'
  return 'APPROVED'
}

function formatDay(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatStamp(value: Date) {
  return `${value.toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })} ET`
}

function approverTitle(name: string, role: string) {
  if (/^shannon gray$/i.test(name.trim())) return 'Assistant Director of Nursing'
  return role
}

export default function PtoApprovalForm({
  request,
  facilityName = FACILITY_NAME,
  facilityLogo = '',
  facilityAddress = '',
  facilityPhone = '',
  approvedBy = '',
  approvedByTitle = '',
}: {
  request: PtoRequest
  facilityName?: string
  facilityLogo?: string
  facilityAddress?: string
  facilityPhone?: string
  approvedBy?: string
  approvedByTitle?: string
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLElement>(null)
  const stamp = statusStamp(request.status)
  const [generated] = useState(() => formatStamp(new Date()))
  const contact = [facilityAddress, facilityPhone].filter(Boolean).join(' · ')
  const shift = SHIFTS.find((item) => item.id === request.shift)
  const hours = FULL_SHIFT_HOURS
  const allRows = datesInRange(request.startDate, request.endDate)
  const rows = allRows.length > 8 ? allRows.slice(0, 8) : allRows
  const hiddenDates = Math.max(0, allRows.length - rows.length)
  const title = approverTitle(approvedBy, approvedByTitle)

  useEffect(() => {
    const fit = () => {
      const stage = stageRef.current
      const sheet = sheetRef.current
      if (!stage || !sheet || window.matchMedia('print').matches) return
      sheet.style.transform = 'none'
      stage.style.width = '8.5in'
      stage.style.height = 'auto'
      const available = Math.max(280, stage.parentElement?.clientWidth || window.innerWidth - 16)
      const scale = Math.min(1, available / sheet.offsetWidth)
      sheet.style.transform = `scale(${scale})`
      stage.style.width = `${sheet.offsetWidth * scale}px`
      stage.style.height = `${sheet.offsetHeight * scale}px`
    }
    fit()
    window.addEventListener('resize', fit)
    const reset = () => {
      if (sheetRef.current) sheetRef.current.style.transform = 'none'
      if (stageRef.current) {
        stageRef.current.style.width = 'auto'
        stageRef.current.style.height = 'auto'
      }
    }
    window.addEventListener('beforeprint', reset)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('beforeprint', reset)
    }
  }, [request.id])

  return (
    <div className="pto-form-stage" ref={stageRef}>
      <article className="print-root pto-approval-form" data-testid="pto-approval-form" ref={sheetRef}>
        <header className="pto-letterhead">
          {facilityLogo ? <img src={facilityLogo} alt={facilityName} /> : null}
          <div>
            <p className="pto-facility-name">{facilityName}</p>
            {contact ? <p className="pto-facility-contact">{contact}</p> : null}
          </div>
        </header>
        <div className="pto-doc-title">
          <div />
          <h2>Paid Time Off / Time-Off Request Approval</h2>
          <div className="pto-doc-meta">
            <div>Request ID: {request.id}</div>
            <div>Generated: {generated}</div>
          </div>
        </div>
        <div className={`pto-stamp ${stamp.toLowerCase()}`}>{stamp}</div>

        <h3>Employee Information</h3>
        <table className="pto-info-table">
          <tbody>
            <tr>
              <th>Employee Name</th>
              <td>{request.staffName}</td>
              <th>Role</th>
              <td>{request.role}</td>
            </tr>
            <tr>
              <th>Request Type</th>
              <td>{request.kind}</td>
              <th>Date Submitted</th>
              <td>None</td>
            </tr>
          </tbody>
        </table>

        <h3>Requested Time Off</h3>
        <table className="pto-shift-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Shift</th>
              <th>Unit/Floor</th>
              <th>Hours</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((date) => (
              <tr key={date}>
                <td>{formatDay(date)}</td>
                <td>{shiftLabel(request.shift)}{shift ? ` · ${shift.hours}` : ''}</td>
                <td>{request.zone === 'House' ? 'House' : request.zone}</td>
                <td>{hours.toFixed(1)}</td>
                <td>{request.status === 'approved' ? 'Removed from schedule' : stamp}</td>
              </tr>
            ))}
            {hiddenDates ? (
              <tr>
                <td colSpan={5}>{hiddenDates} more dates removed from schedule</td>
              </tr>
            ) : null}
            <tr className="pto-total-row">
              <td colSpan={3}>Total hours</td>
              <td>{(allRows.length * hours).toFixed(1)}</td>
              <td />
            </tr>
          </tbody>
        </table>
        {request.note ? <p className="pto-note-line">Shift / partial-day note: {request.note}</p> : null}

        <h3>Employee Reason / Notes</h3>
        <div className="pto-note-box">{noteText(request.note)}</div>

        <h3>Admin Note</h3>
        <div className="pto-note-box">{noteText(request.decisionNote)}</div>
        {(request.amendments ?? []).slice(-2).map((amendment) => (
          <p className="pto-amendment-line" key={`${amendment.editedAt}-${amendment.newStartDate}`}>
            {ptoAmendmentLabel(amendment)}
          </p>
        ))}

        <section className="pto-approval-block">
          <h3>Approval</h3>
          <table className="pto-info-table">
            <tbody>
              <tr>
                <th>Approved By</th>
                <td>{approvedBy || 'None'}{title ? `, ${title}` : ''}</td>
              </tr>
              <tr>
                <th>Approval Date/Time</th>
                <td>None</td>
              </tr>
            </tbody>
          </table>
          <div className="pto-sign-grid">
            <div>
              <div className="pto-sign-line">{request.adminSignature && !request.adminSignatureVoid ? <img src={request.adminSignature} alt="Administrator signature" /> : null}</div>
              <div className="pto-sign-label">Administrator / DON Signature</div>
              {request.adminSignature && !request.adminSignatureVoid ? <div className="pto-sign-meta">Electronically signed by {request.adminSignerName}{request.adminSignerTitle ? `, ${request.adminSignerTitle}` : ''}</div> : null}
              {request.adminSignatureVoid ? <div className="pto-sign-meta">Signature void: {request.adminSignatureVoidReason || 'Approval changed'}</div> : null}
            </div>
            <div><div className="pto-sign-line">{request.adminSignedAt && !request.adminSignatureVoid ? request.adminSignedAt : ''}</div><div className="pto-sign-label">Date</div></div>
            <div>
              <div className="pto-sign-line">{request.employeeSignature ? <img src={request.employeeSignature} alt="Employee signature" /> : null}</div>
              <div className="pto-sign-label">Employee Acknowledgment Signature</div>
            </div>
            <div><div className="pto-sign-line">{request.employeeSignedAt || ''}</div><div className="pto-sign-label">Date</div></div>
          </div>
        </section>

        <footer className="pto-form-footer">
          <span>{facilityName}, Confidential Personnel Record</span>
          <span>Page 1</span>
          <span>Generated by Big Shift Energy</span>
        </footer>
      </article>
    </div>
  )
}
