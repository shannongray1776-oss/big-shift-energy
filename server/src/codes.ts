import { randomBytes } from 'node:crypto'

export function generateStaffJoinCode(): string {
  const value = 1000 + (randomBytes(2).readUInt16BE(0) % 9000)
  return `BSE-${value}`
}

export function generateAgencyJoinCode(): string {
  const value = 100 + (randomBytes(2).readUInt16BE(0) % 900)
  return `BSE-A${value}`
}

export function generateAdminJoinCode(): string {
  const value = 100 + (randomBytes(2).readUInt16BE(0) % 900)
  return `BSE-AD${value}`
}

export function normalizeJoinCode(code: string): string {
  return decodeURIComponent(code).trim().toUpperCase()
}
