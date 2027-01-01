import type { DemoTab } from './types'

const TAB_ALIASES: Record<string, DemoTab> = {
  dashboard: 'dashboard',
  board: 'board',
  daily: 'board',
  'open-shifts': 'board',
  calendar: 'calendar',
  monthly: 'calendar',
  requests: 'requests',
  pto: 'pto',
  accounts: 'accounts',
  announcements: 'announcements',
  chat: 'chat',
  calloffs: 'calloffs',
  review: 'review',
  'change-review': 'review',
}

export function demoTabFromRequest(value: string | null | undefined): DemoTab | '' {
  const key = String(value || '')
    .trim()
    .toLowerCase()
  return TAB_ALIASES[key] ?? ''
}

export function demoPathWithTab(tab: DemoTab | 'open-shifts' | 'announcements'): string {
  return `/demo?tab=${encodeURIComponent(tab)}`
}
