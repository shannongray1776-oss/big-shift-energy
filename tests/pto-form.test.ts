import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { markAssignmentsForPto, PTO_KINDS } from '../src/lib/pto'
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
})
