import { useMemo } from 'react'
import ThreeShiftBoard from './ShiftBoard'
import { PaPpdBadge } from './PaRatioBadge'
import { createSeedState, SAMPLE_DATES } from '../data/sample'
import { evaluatePaDay, evaluatePaPpd } from '../lib/paRatios'
import { buildDayBoards, dayMetrics, formatHours, formatPpd } from '../lib/staffing'

const noop = () => undefined

export default function ProductPreview() {
  const preview = useMemo(() => {
    const seed = createSeedState()
    const date = SAMPLE_DATES[0].iso
    const metrics = dayMetrics(seed.assignments, date, seed.censusByDate[date], seed.extraHours)
    return {
      metrics,
      boards: buildDayBoards(seed.assignments, date),
      paByShift: evaluatePaDay(seed.assignments, date, seed.censusByDate[date]),
      paPpd: evaluatePaPpd(metrics.ppd, seed.censusByDate[date], metrics.totalHours),
    }
  }, [])

  return (
    <div className="product-preview" aria-label="V2 daily schedule preview">
      <div className="browser-chrome">
        <span />
        <span />
        <span />
        <p>oakridge.bigshift.energy / daily-schedule</p>
      </div>
      <div className="preview-toolbar">
        <strong>Mon, Dec 21</strong>
        <span className="tabular">Census {preview.metrics.census}</span>
        <span className="tabular">Live PPD {formatPpd(preview.metrics.ppd)}</span>
        <PaPpdBadge compliance={preview.paPpd} />
        <span className="tabular">Agency {formatHours(preview.metrics.agencyHours)}h</span>
        {preview.metrics.boards.some((board) => board.header.short) ? (
          <span className="status-tag tag-need">NEED</span>
        ) : (
          <span className="status-tag tag-covered">Covered</span>
        )}
      </div>
      <ThreeShiftBoard
        boards={preview.boards}
        mobileShift="1"
        onMobileShift={noop}
        compact
        paByShift={preview.paByShift}
        actions={{
          onFill: noop,
          onMove: noop,
          onCallOff: noop,
          onNcns: noop,
          onCancel: noop,
          onRestore: noop,
          onEdit: noop,
        }}
      />
    </div>
  )
}
