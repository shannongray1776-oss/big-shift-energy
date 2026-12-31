import { useMemo } from 'react'
import DashboardHome from './DashboardHome'
import MonthCalendar from './MonthCalendar'
import ProductPreview from './ProductPreview'
import { SEEDED_ANNOUNCEMENTS } from '../lib/announcements'
import { complianceTrendForDate } from '../lib/complianceTrend'
import { countMonthNeeds, datesInMonth, DEMO_MONTH } from '../lib/masterSchedule'
import { evaluatePaDay, evaluatePaPpd } from '../lib/paRatios'
import { buildDayBoards, dayMetrics, formatHours, STARTING_CENSUS } from '../lib/staffing'
import { createSeedState, loadChatMessages, SAMPLE_DATES } from '../data/sample'
import type { ShiftId } from '../lib/types'

const noop = () => undefined

function useSampleDay() {
  return useMemo(() => {
    const seed = createSeedState()
    const date = SAMPLE_DATES[0].iso
    const census = seed.censusByDate[date] ?? STARTING_CENSUS
    const metrics = dayMetrics(seed.assignments, date, census, seed.extraHours)
    const boards = buildDayBoards(seed.assignments, date)
    const paByShift = evaluatePaDay(seed.assignments, date, census)
    const paPpd = evaluatePaPpd(metrics.ppd, census, metrics.totalHours)
    const ratiosMet = (['1', '2', '3'] as ShiftId[]).every((shift) => paByShift[shift].ok) && paPpd.ok
    return { seed, date, census, metrics, boards, paByShift, paPpd, ratiosMet }
  }, [])
}

export function DashboardPreview() {
  const sample = useSampleDay()
  const needs = sample.boards.flatMap((board) => board.needs)
  const trend = complianceTrendForDate(
    sample.seed.assignments,
    sample.date,
    sample.seed.censusByDate,
    sample.seed.extraHours,
  )

  return (
    <div className="marketing-preview" aria-label="Fictional Oakridge Meadows dashboard preview">
      <div className="preview-toolbar">
        <strong>Oakridge Meadows · fictional 96-bed sample</strong>
        <span className="tabular">Census {sample.metrics.census}</span>
        <span className="tabular">Open shifts {needs.length}</span>
        <span className="tabular">Agency {formatHours(sample.metrics.agencyHours)}h</span>
      </div>
      <DashboardHome
        metrics={sample.metrics}
        paPpd={sample.paPpd}
        ratiosMet={sample.ratiosMet}
        needs={needs}
        notificationCount={2}
        notificationHint="Sample requests waiting"
        trend={trend}
        announcements={SEEDED_ANNOUNCEMENTS}
        chatPreview={loadChatMessages()}
        assignments={sample.seed.assignments}
        date={sample.date}
        extraHours={sample.seed.extraHours}
        onOpenDaily={noop}
        onOpenNotifications={noop}
        onOpenAnnouncements={noop}
        onOpenChat={noop}
      />
    </div>
  )
}

export function SchedulePreview() {
  return (
    <div className="marketing-preview" aria-label="Fictional daily schedule preview">
      <ProductPreview />
    </div>
  )
}

export function MonthlyPreview() {
  const sample = useMemo(() => {
    const seed = createSeedState()
    return countMonthNeeds(seed.assignments, datesInMonth(DEMO_MONTH), seed.censusByDate)
  }, [])

  return (
    <div className="marketing-preview" aria-label="Fictional monthly staffing needs preview">
      <div className="preview-toolbar">
        <strong>Monthly coverage · fictional sample</strong>
        <span className="tabular">Open needs {sample.total}</span>
        <span className="tabular">RN {sample.byRole.RN}</span>
        <span className="tabular">LPN {sample.byRole.LPN}</span>
        <span className="tabular">CNA {sample.byRole.CNA}</span>
      </div>
      <MonthCalendar
        month={DEMO_MONTH}
        selected="2026-12-21"
        needByDate={sample.byDate}
        needByDateRole={sample.byDateRole}
        onSelect={noop}
      />
    </div>
  )
}
