export interface Announcement {
  id: string
  title: string
  body: string
  pinned?: boolean
  priority?: 'normal' | 'urgent'
  createdAt: string
  emailAlertStatus?: string
  attachments?: { name: string; mime: string; dataUrl: string }[]
}

export const ANNOUNCEMENT_STORAGE_KEY = 'bse-demo-announcements-v1'

export const SEEDED_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
    title: 'Holiday coverage huddle',
    body: 'Christmas Day census is holding at 84. Confirm House RN coverage before 6:45 AM and keep night LPN hours at 17 or above.',
    pinned: true,
    createdAt: '2026-12-24T12:10:00.000Z',
  },
  {
    id: 'ann-2',
    title: '2nd Floor evening LPN hole',
    body: 'If the 2nd Floor 2nd-shift LPN NEED is still open after lunch, post Urgent Need first, then Agency Sync.',
    createdAt: '2026-12-23T18:40:00.000Z',
  },
  {
    id: 'ann-3',
    title: 'PTO approvals stay in-house',
    body: 'Approve PTO and Unpaid Time Off from PTO Requests. Agency staff never see or factor into time-off queues.',
    createdAt: '2026-12-22T09:15:00.000Z',
  },
]

export function loadAnnouncements(): Announcement[] {
  try {
    const raw = localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY)
    if (!raw) return SEEDED_ANNOUNCEMENTS.map((item) => ({ ...item }))
    const parsed = JSON.parse(raw) as Announcement[]
    if (!Array.isArray(parsed) || parsed.length === 0) return SEEDED_ANNOUNCEMENTS.map((item) => ({ ...item }))
    return parsed
  } catch {
    return SEEDED_ANNOUNCEMENTS.map((item) => ({ ...item }))
  }
}

export function saveAnnouncements(items: Announcement[]): void {
  localStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, JSON.stringify(items))
}
