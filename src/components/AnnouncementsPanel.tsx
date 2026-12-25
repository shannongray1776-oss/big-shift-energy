import ClampedText from './ClampedText'
import PageHeader from './PageHeader'
import type { Announcement } from '../lib/announcements'

export default function AnnouncementsPanel({ items }: { items: Announcement[] }) {
  return (
    <section className="panel announcements-panel page-panel" data-testid="announcements-panel">
      <PageHeader
        kicker="Facility updates"
        title="Announcements"
        description="Facility notes for the live board. Pinned items stay at the top."
      />
      <div className="dash-preview dash-announcements">
        {items.map((item) => (
          <article key={item.id} className={`announcement-card${item.pinned ? ' pinned' : ''}`}>
            {item.pinned ? <span className="announcement-badge pin">Pinned</span> : null}
            <strong>{item.title}</strong>
            <ClampedText text={item.body} lines={3} />
          </article>
        ))}
      </div>
    </section>
  )
}
