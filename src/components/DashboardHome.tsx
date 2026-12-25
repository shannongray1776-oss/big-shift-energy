import { PaPpdBadge } from './PaRatioBadge'
import HoursBreakdownCard from './HoursBreakdownCard'
import type { ComplianceTrend } from '../lib/complianceTrend'
import type { Announcement } from '../lib/announcements'
import type { PaPpdCompliance } from '../lib/paRatios'
import { formatPpd } from '../lib/staffing'
import type { ChatMessage, DayMetrics, NeedSlot } from '../lib/types'

function ComplianceTrendCard({ trend }: { trend: ComplianceTrend }) {
  return (
    <article className={`compliance-trend ${trend.tone}`} data-testid="compliance-trend">
      <small>Week-over-Week Compliance Trend</small>
      <strong>{trend.label}</strong>
      <span>{trend.subline}</span>
    </article>
  )
}

export default function DashboardHome({
  metrics,
  paPpd,
  ratiosMet,
  needs,
  notificationCount,
  notificationHint,
  trend,
  announcements,
  chatPreview,
  onOpenDaily,
  onOpenNotifications,
  onOpenAnnouncements,
  onOpenChat,
}: {
  metrics: DayMetrics
  paPpd: PaPpdCompliance
  ratiosMet: boolean
  needs: NeedSlot[]
  notificationCount: number
  notificationHint: string
  trend: ComplianceTrend
  announcements: Announcement[]
  chatPreview: ChatMessage[]
  onOpenDaily: () => void
  onOpenNotifications: () => void
  onOpenAnnouncements: () => void
  onOpenChat: () => void
}) {
  return (
    <section className="dash-home" data-testid="dashboard-home">
      <div className="dash-alert-row">
        <button type="button" className="dash-alert urgent" data-testid="urgent-needs" onClick={onOpenDaily}>
          <strong>Urgent Needs · {needs.length}</strong>
          <span>
            {needs[0]
              ? needs[0].detail ?? `NEED ${needs[0].role} · ${needs[0].zone} · ${needs[0].timeLabel}`
              : 'All shifts covered for this date.'}
          </span>
        </button>
        <button type="button" className="dash-alert notice" data-testid="new-notifications" onClick={onOpenNotifications}>
          <strong>New Notifications · {notificationCount}</strong>
          <span>{notificationHint}</span>
        </button>
      </div>

      <div className="dash-kpis">
        <article className="dash-kpi">
          <span>Census</span>
          <strong>{metrics.census}</strong>
        </article>
        <article className={`dash-kpi ${metrics.ppd < 3.2 ? 'warn' : 'ok'}`}>
          <span>Live PPD</span>
          <strong>{formatPpd(metrics.ppd)}</strong>
        </article>
        <article className={`dash-kpi ${ratiosMet ? 'ok' : 'warn'}`}>
          <span>Ratios</span>
          <strong>{ratiosMet ? 'Met' : 'Short'}</strong>
        </article>
      </div>
      <PaPpdBadge compliance={paPpd} />

      <ComplianceTrendCard trend={trend} />
      <HoursBreakdownCard metrics={metrics} />

      <div className="dash-split">
        <section className="dash-panel">
          <header>
            <h2>Announcements</h2>
            <button type="button" className="plain-link" onClick={onOpenAnnouncements}>
              Open
            </button>
          </header>
          <div className="dash-preview">
            {announcements.length ? (
              announcements.slice(0, 3).map((item) => (
                <article key={item.id}>
                  <strong>{item.title}</strong>
                  <p>{item.body}</p>
                </article>
              ))
            ) : (
              <p className="muted">No announcements yet.</p>
            )}
          </div>
        </section>
        <section className="dash-panel">
          <header>
            <h2>Team Chat</h2>
            <button type="button" className="plain-link" onClick={onOpenChat}>
              Open
            </button>
          </header>
          <div className="dash-preview">
            {chatPreview.length ? (
              chatPreview.slice(0, 3).map((item) => (
                <article key={item.id}>
                  <strong>
                    {item.sender.name} · {item.sender.role}
                  </strong>
                  <p>{item.body}</p>
                </article>
              ))
            ) : (
              <p className="muted">No recent messages.</p>
            )}
          </div>
        </section>
      </div>
    </section>
  )
}
