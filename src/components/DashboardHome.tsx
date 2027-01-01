import { PaPpdBadge } from './PaRatioBadge'
import ClampedText from './ClampedText'
import type { ComplianceTrend } from '../lib/complianceTrend'
import type { Announcement } from '../lib/announcements'
import type { PaPpdCompliance } from '../lib/paRatios'
import { formatPpd } from '../lib/staffing'
import type { ChatMessage, DayMetrics, NeedSlot } from '../lib/types'
import { formatDayContext, ppdContextLabel } from '../lib/accessViews'
import { OutageWatchCard, type OutageBrief } from './LiveParityPanels'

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
  onOpenNeed,
  onOpenNotifications,
  onOpenAnnouncements,
  onOpenChat,
  onOpenTab,
  date,
  today,
  supervisor = false,
  admin = false,
  outage,
  facilityName,
  canEditOutage = false,
  onSaveOutage,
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
  onOpenNeed?: (need: NeedSlot) => void
  onOpenNotifications: () => void
  onOpenAnnouncements: () => void
  onOpenChat: () => void
  onOpenTab?: (tab: string) => void
  date?: string
  today?: string
  supervisor?: boolean
  admin?: boolean
  outage?: OutageBrief
  facilityName?: string
  canEditOutage?: boolean
  onSaveOutage?: (brief: OutageBrief) => void
}) {
  const ppdLabel = ppdContextLabel(date ?? '', today ?? '')
  return (
    <section className="dash-home" data-testid="dashboard-home">
      {supervisor ? (
        <section className="supervisor-dash" data-testid="supervisor-dashboard">
          <p className="dash-section-kicker">RN Supervisor Account</p>
          <h2>Supervisor Dashboard</h2>
          <p className="muted">Facility staffing management workspace</p>
          <div className="supervisor-dash-list">
            {[
              ['dashboard', 'Facility Staffing Overview'],
              ['board', 'Daily Schedule'],
              ['calendar', 'Coverage Management'],
              ['board', 'Staffing Ratios'],
              ['board', 'Staffing Notes'],
              ['chat', 'Team Chat'],
            ].map(([tab, label]) => (
              <button
                key={label}
                type="button"
                className="supervisor-dash-item"
                onClick={() => (tab === 'board' && label === 'Daily Schedule' ? onOpenDaily() : onOpenTab?.(tab))}
              >
                <span>{label}</span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <div className="dash-kpis">
        <article className="dash-kpi">
          <span>Census</span>
          <strong>{metrics.census}</strong>
        </article>
        <article className={`dash-kpi ${metrics.ppd < 3.2 ? 'warn' : 'ok'}`}>
          <span>{ppdLabel}</span>
          <strong>{formatPpd(metrics.ppd)}</strong>
        </article>
        <article className={`dash-kpi ${ratiosMet ? 'ok' : 'warn'}`}>
          <span>Ratios</span>
          <strong>{ratiosMet ? 'Met' : 'Short'}</strong>
        </article>
      </div>
      <PaPpdBadge compliance={paPpd} />
      {date ? <p className="muted date-context">{`${formatDayContext(date, today ?? '')} · ${ppdLabel}`}</p> : null}

      <div className="dash-alert-row">
        <button
          type="button"
          className={`dash-alert ${needs.length ? 'urgent' : 'ok'}`}
          data-testid="urgent-needs"
          onClick={() => (needs[0] && onOpenNeed ? onOpenNeed(needs[0]) : onOpenDaily())}
        >
          <strong>{needs.length ? `Urgent Needs · ${needs.length}` : 'Urgent Needs · Covered'}</strong>
          <span>
            {needs[0]
              ? needs[0].detail ?? `NEED ${needs[0].role} · ${needs[0].zone} · ${needs[0].timeLabel}`
              : ratiosMet
                ? 'All staffing needs are covered for this date.'
                : 'Scheduled Positions: Filled. Staffing Requirements: Short. Additional coverage required to meet configured staffing ratios.'}
          </span>
        </button>
        <button type="button" className="dash-alert notice" data-testid="new-notifications" onClick={onOpenNotifications}>
          <strong>
            {admin ? `Change Review · ${notificationCount} unread` : `New Notifications · ${notificationCount}`}
          </strong>
          <span>{notificationHint}</span>
        </button>
      </div>

      {outage && facilityName ? (
        <OutageWatchCard
          brief={outage}
          facilityName={facilityName}
          canEdit={canEditOutage}
          onSave={onSaveOutage ?? (() => undefined)}
        />
      ) : null}

      <ComplianceTrendCard trend={trend} />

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
                  {item.priority === 'urgent' ? <span className="announcement-badge urgent">Urgent</span> : null}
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
