import { afterEach, describe, expect, it } from 'vitest'
import { loadAccountEmails, saveAccountEmail, staffEmailAccounts } from '../src/lib/emailAlerts'

const store = new Map<string, string>()

Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value) },
    removeItem: (key: string) => { store.delete(key) },
  },
  configurable: true,
})

afterEach(() => store.clear())

describe('account email', () => {
  it('saves a validated unique email and uses it for staff mail', () => {
    const saved = saveAccountEmail('staff-1', 'Maya.Chen@Example.com')
    expect(saved['staff-1']).toBe('maya.chen@example.com')
    expect(loadAccountEmails()['staff-1']).toBe('maya.chen@example.com')
    expect(() => saveAccountEmail('staff-2', 'maya.chen@example.com', saved)).toThrow(/already exists/)
    expect(() => saveAccountEmail('staff-2', 'not-an-email', saved)).toThrow(/valid email/)

    const accounts = staffEmailAccounts(
      [{ id: 'staff-1', name: 'Maya Chen', role: 'CNA', agency: false }],
      {},
      saved,
    )
    expect(accounts[0]?.email).toBe('maya.chen@example.com')
  })
})
