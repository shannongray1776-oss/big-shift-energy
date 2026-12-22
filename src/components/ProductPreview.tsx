import { useMemo } from 'react'
import ThreeShiftBoard from './ShiftBoard'
import { createSeedState, SAMPLE_DATES } from '../data/sample'
import { buildDayBoards, dayMetrics, formatHours, formatPpd } from '../lib/staffing'

const noop = () => undefined

export default function ProductPreview() {
  const preview = useMemo(() => {
    const seed = createSeedState()
    const date = SAMPLE_DATES[0].iso
    return {
      metrics: dayMetrics(seed.assignments, date, seed.censusByDate[date], seed.extraHours),
      boards: buildDayBoards(seed.assignments, date),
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
