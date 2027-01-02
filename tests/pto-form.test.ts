import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { amendApprovedPto, markAssignmentsForPto, ptoAmendmentLabel, PTO_KINDS } from '../src/lib/pto'
import type { DemoState } from '../src/lib/types'
import { renderSignedPtoPdf } from '../server/src/ptoApprovalPdf'

describe('PTO approval form', () => {
  it('keeps PTO and Unpaid Time Off as the only request types', () => {
    expect(PTO_KINDS).toEqual(['PTO', 'Unpaid Time Off'])
  })

  it('renders the official letter form from the facility name', () => {
    const source = readFileSync(new URL('../src/components/PtoApprovalForm.tsx', import.meta.url), 'utf8')
    expect(source).toContain('Paid Time Off / Time-Off Request Approval')
    expect(source).toContain('facilityName')
    expect(source).toContain('facilityLogo')
    expect(source).toContain('Removed from schedule')
    expect(source).toContain('Administrator / DON Signature')
    expect(source).toContain('Employee Acknowledgment Signature')
    expect(source).toContain('Electronically signed by')
    expect(source).toContain('Confidential Personnel Record')
    expect(source).toContain('ptoAmendmentLabel')
    expect(source).not.toContain('Huntingdon Park')
    expect(source).not.toContain('Big Shift Energy</p>')
  })

  it('marks PTO by staff account id when the schedule row is linked', () => {
    const marked = markAssignmentsForPto([
      {
        id: 'a1',
        name: 'Wendy Drenning',
        staffId: 'acct-drenning',
        role: 'CNA',
        zone: '1st Floor',
        shift: '1',
        date: '2026-12-21',
        length: 1,
        kind: 'regular',
        calledOff: false,
      },
    ], {
      id: 'pto-1',
      kind: 'PTO',
      status: 'approved',
      staffName: 'W. Drenning',
      staffId: 'acct-drenning',
      role: 'CNA',
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      shift: '1',
      zone: '1st Floor',
      note: '',
    })
    expect(marked[0]?.pto).toBe(true)
  })

  it('falls back to the schedule name when a staff id is missing', () => {
    const marked = markAssignmentsForPto([
      {
        id: 'a2',
        name: 'W. Drenning',
        role: 'CNA',
        zone: '1st Floor',
        shift: '1',
        date: '2026-12-21',
        length: 1,
        kind: 'regular',
        calledOff: false,
      },
    ], {
      id: 'pto-2',
      kind: 'PTO',
      status: 'approved',
      staffName: 'W. Drenning',
      role: 'CNA',
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      shift: '1',
      zone: '1st Floor',
      note: '',
    })
    expect(marked[0]?.pto).toBe(true)
  })

  it('renders a signed approval PDF', async () => {
    const pdf = await renderSignedPtoPdf({
      facilityName: 'Oakridge Meadows Skilled Nursing & Rehab',
      requestId: 'pto-approved-1',
      staffName: 'Keisha Brown',
      role: 'CNA',
      kind: 'PTO',
      dates: '2026-12-21',
      shift: '1',
      zone: '1st Floor',
      note: 'Approved',
      signerName: 'Administrator',
      signerTitle: 'Administrator',
      signedAt: 'Jan 1, 2027 ET',
    })
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  })

  it('keeps a worst-case signed approval PDF on one page', async () => {
    const pdf = await renderSignedPtoPdf({
      facilityName: 'Oakridge Meadows Skilled Nursing and Rehabilitation Center With A Very Long Facility Name',
      requestId: 'pto-worst-case-long-request-identifier',
      staffName: 'Cindi Morgan-Worthington Extra Long Employee Name',
      role: 'LPN',
      kind: 'PTO',
      dates: '2027-02-01 through 2027-02-14, including every night shift in that range',
      shift: 'Night Shift 10P-6A',
      zone: '2nd Floor',
      note: 'Family appointment with a very long explanation that continues across several lines and includes travel, coverage notes, and a request to keep the original shifts listed even when the text would otherwise wrap onto another page.',
      signerName: 'Shannon Gray',
      signerTitle: 'Assistant Director of Nursing',
      signedAt: 'January 1, 2027 at 4:12 PM ET',
      signaturePng: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    })
    const raw = pdf.toString('latin1')
    const pages = raw.match(/\/Type\s*\/Page(?!s)/g) || []
    expect(pages).toHaveLength(1)
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  })

  it('amends an approved request without voiding signatures and restores shifts only when asked', () => {
    const request = {
      id: 'pto-approved-1',
      kind: 'PTO' as const,
      status: 'approved' as const,
      staffName: 'Keisha Brown',
      role: 'CNA' as const,
      startDate: '2026-12-21',
      endDate: '2026-12-22',
      shift: '1' as const,
      zone: '1st Floor' as const,
      note: 'Approved',
      adminSignature: 'data:image/png;base64,abc',
      employeeSignature: 'data:image/png;base64,def',
    }
    const state = {
      assignments: [
        {
          id: 'keep',
          name: 'Keisha Brown',
          role: 'CNA',
          zone: '1st Floor',
          shift: '1',
          date: '2026-12-21',
          length: 1,
          kind: 'regular',
          calledOff: false,
          pto: true,
          ptoKind: 'PTO',
        },
        {
          id: 'drop',
          name: 'Keisha Brown',
          role: 'CNA',
          zone: '1st Floor',
          shift: '1',
          date: '2026-12-22',
          length: 1,
          kind: 'regular',
          calledOff: false,
          pto: true,
          ptoKind: 'PTO',
        },
        {
          id: 'add',
          name: 'Keisha Brown',
          role: 'CNA',
          zone: '1st Floor',
          shift: '2',
          date: '2026-12-21',
          length: 1,
          kind: 'regular',
          calledOff: false,
        },
      ],
      ptoRequests: [request],
    } as DemoState

    const kept = amendApprovedPto(state, request.id, {
      kind: 'Unpaid Time Off',
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      shift: '1',
      decisionNote: 'Shortened after coverage changed',
      restoreRemovedShifts: false,
      editedBy: 'Administrator',
      editedAt: 'Jan 2, 2027',
    })
    expect(kept.ptoRequests[0]?.adminSignature).toBe(request.adminSignature)
    expect(kept.ptoRequests[0]?.employeeSignature).toBe(request.employeeSignature)
    expect(kept.ptoRequests[0]?.kind).toBe('Unpaid Time Off')
    expect(kept.assignments.find((item) => item.id === 'drop')?.pto).toBe(true)
    expect(kept.assignments.find((item) => item.id === 'keep')?.ptoKind).toBe('Unpaid Time Off')
    expect(ptoAmendmentLabel(kept.ptoRequests[0]!.amendments![0]!)).toBe(
      'Amended by Administrator on Jan 2, 2027: 2026-12-21 – 2026-12-22 -> 2026-12-21',
    )

    const restored = amendApprovedPto(state, request.id, {
      kind: 'PTO',
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      shift: '2',
      decisionNote: 'Moved to second shift',
      restoreRemovedShifts: true,
      editedBy: 'Administrator',
      editedAt: 'Jan 2, 2027',
    })
    expect(restored.assignments.find((item) => item.id === 'drop')?.pto).toBe(false)
    expect(restored.assignments.find((item) => item.id === 'keep')?.pto).toBe(false)
    expect(restored.assignments.find((item) => item.id === 'add')?.pto).toBe(true)
  })

  it('keeps an amended signed approval PDF on one page', async () => {
    const pdf = await renderSignedPtoPdf({
      facilityName: 'Oakridge Meadows Skilled Nursing & Rehab',
      requestId: 'pto-approved-1',
      staffName: 'Keisha Brown',
      role: 'CNA',
      kind: 'PTO',
      dates: '2026-12-21',
      shift: '1',
      zone: '1st Floor',
      note: 'Approved',
      signerName: 'Administrator',
      signerTitle: 'Administrator',
      signedAt: 'Jan 1, 2027 ET',
      amendmentLine: 'Amended by Administrator on Jan 2, 2027: 2026-12-21 – 2026-12-22 -> 2026-12-21',
    })
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) || []
    expect(pages).toHaveLength(1)
  })
})
