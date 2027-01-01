import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PTO_KINDS } from '../src/lib/pto'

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
    expect(source).toContain('Confidential Personnel Record')
    expect(source).not.toContain('Huntingdon Park')
    expect(source).not.toContain('Big Shift Energy</p>')
  })
})
