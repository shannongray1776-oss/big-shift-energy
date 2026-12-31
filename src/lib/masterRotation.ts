export const DEFAULT_WEEK1_SUNDAY = '2026-12-27'
export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export interface RotationDay {
  weekday: number
  timeRange: string
  hours: number
}

export interface MasterRotation {
  staffName: string
  role: string
  week1: RotationDay[]
  week2: RotationDay[]
}

export const SHIFT_PRESETS = [
  { timeRange: '6A-2P', label: '6a–2p', hours: 7.5 },
  { timeRange: '2P-10P', label: '2p–10p', hours: 7.5 },
  { timeRange: '10P-6A', label: '10p–6a', hours: 7.5 },
  { timeRange: '6A-6P', label: '6a–6p', hours: 11.5 },
  { timeRange: '6P-6A', label: '6p–6a', hours: 11.5 },
  { timeRange: '7A-3P', label: '7A–3P', hours: 8 },
  { timeRange: '3P-11P', label: '3P–11P', hours: 8 },
  { timeRange: '11P-7A', label: '11P–7A', hours: 8 },
]

export function weekIndexForDate(iso: string, week1Sunday = DEFAULT_WEEK1_SUNDAY): 1 | 2 {
  const start = Date.parse(`${week1Sunday}T00:00:00Z`)
  const day = Date.parse(`${iso}T00:00:00Z`)
  const weeks = Math.floor((day - start) / (7 * 24 * 60 * 60 * 1000))
  return weeks % 2 === 0 ? 1 : 2
}

export function datesForRotationMonth(rotation: MasterRotation, month: string, week1Sunday = DEFAULT_WEEK1_SUNDAY): string[] {
  const [year, mon] = month.split('-').map(Number)
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate()
  const dates: string[] = []
  for (let day = 1; day <= last; day += 1) {
    const iso = `${month}-${String(day).padStart(2, '0')}`
    const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay()
    const week = weekIndexForDate(iso, week1Sunday)
    const pattern = week === 1 ? rotation.week1 : rotation.week2
    if (pattern.some((item) => item.weekday === weekday)) dates.push(iso)
  }
  return dates
}

export function rotationSummary(rotation: MasterRotation): string {
  const label = (days: RotationDay[]) =>
    days
      .map((item) => WEEKDAY_LABELS[item.weekday])
      .join(', ') || 'none'
  const hours = [...rotation.week1, ...rotation.week2]
    .map((item) => `${item.timeRange} ${item.hours.toFixed(1)}h`)
    .filter((item, index, list) => list.indexOf(item) === index)
    .join(' + ')
  return `Week 1: ${label(rotation.week1)} · Week 2: ${label(rotation.week2)}${hours ? ` · ${hours}` : ''}`
}
