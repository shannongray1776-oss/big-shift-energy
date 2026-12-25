import type { Announcement } from '../lib/announcements'

export default function AnnouncementsPanel({ items }: { items: Announcement[] }) {
  return (
    <section className="panel announcements-panel" data-testid="announcements-panel">
      <h3>Announcements</h3>
      <p className="muted">Facility notes for the live board. Pinned items stay at the top.</p>
      <div className="dash-preview" style={{ marginTop: 12 }}>
        {items.map((item) => (
          <article key={item.id} className={item.pinned ? 'is-pinned' : undefined}>
            <strong>
              {item.pinned ? 'Pinned · ' : ''}
              {item.title}
            </strong>
            <p>{item.body}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
