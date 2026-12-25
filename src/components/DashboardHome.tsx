import { PaPpdBadge } from './PaRatioBadge'
import ClampedText from './ClampedText'
import HoursBreakdownCard from './HoursBreakdownCard'
import type { ComplianceTrend } from '../lib/complianceTrend'
import type { Announcement } from '../lib/announcements'
import type { PaPpdCompliance } from '../lib/paRatios'
import { formatPpd } from '../lib/staffing'
import type { Assignment, ChatMessage, DayMetrics, ExtraHoursEntry, NeedSlot } from '../lib/types'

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
  assignments,
  date,
  extraHours,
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
  assignments: Assignment[]
  date: string
  extraHours: ExtraHoursEntry[]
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
      <HoursBreakdownCard assignments={assignments} date={date} extraHours={extraHours} />

      <div className="dash-split dash-lower">
        <section className="dash-panel dash-panel-announcements">
          <header className="dash-panel-head">
            <div>
              <p className="dash-section-kicker">Facility updates</p>
              <h2>Announcements</h2>
            </div>
            <button type="button" className="dash-quick-action" onClick={onOpenAnnouncements}>
              Open board
            </button>
          </header>
          <div className="dash-preview dash-announcements" data-testid="dashboard-announcements">
            {announcements.length ? (
              announcements.slice(0, 3).map((item) => (
                <article
                  key={item.id}
                  className={`announcement-card dash-announcement-card${item.pinned ? ' pinned' : ''}`}
                  data-testid="dashboard-announcement-card"
                >
                  {item.pinned ? <span className="announcement-badge pin">Pinned</span> : null}
                  <strong>{item.title}</strong>
                  <ClampedText text={item.body} lines={3} testId="dashboard-announcement-see-more" />
                </article>
              ))
            ) : (
              <p className="muted">No announcements yet.</p>
            )}
          </div>
        </section>
        <section className="dash-panel dash-panel-chat">
          <header className="dash-panel-head">
            <div>
              <p className="dash-section-kicker">Staff messages</p>
              <h2>Team Chat</h2>
            </div>
            <button type="button" className="dash-quick-action" onClick={onOpenChat}>
              Open chat
            </button>
          </header>
          <div className="dash-preview dash-chat" data-testid="dashboard-chat">
            {chatPreview.length ? (
              chatPreview.slice(0, 3).map((item) => (
                <article key={item.id} className="dash-chat-row" data-testid="dashboard-chat-row">
                  <div className="dash-chat-row-head">
                    <strong>{item.sender.name}</strong>
                    <span className={`chat-role-badge role-${item.sender.role.toLowerCase()}`}>{item.sender.role}</span>
                  </div>
                  <ClampedText text={item.body} lines={3} testId="dashboard-chat-see-more" />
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
