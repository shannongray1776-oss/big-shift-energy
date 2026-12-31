import { useState, type FormEvent } from 'react'
import ClampedText from './ClampedText'
import PageHeader from './PageHeader'
import type { Announcement } from '../lib/announcements'

export default function AnnouncementsPanel({
  items,
  canPost = false,
  onPost,
  allowAttachments = false,
}: {
  items: Announcement[]
  canPost?: boolean
  onPost?: (input: { title: string; body: string; priority: 'normal' | 'urgent'; attachments?: Announcement['attachments'] }) => void
  allowAttachments?: boolean
}) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal')
  const [attachments, setAttachments] = useState<NonNullable<Announcement['attachments']>>([])
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim() || !body.trim()) {
      setError('Enter a title and announcement text.')
      return
    }
    onPost?.({ title: title.trim(), body: body.trim(), priority, attachments })
    setTitle('')
    setBody('')
    setPriority('normal')
    setAttachments([])
    setError('')
  }

  return (
    <section className="panel announcements-panel page-panel" data-testid="announcements-panel">
      <PageHeader
        kicker="Facility updates"
        title="Announcements"
        description="Facility notes for the live board. Pinned items stay at the top. Posting an announcement sends email alerts to staff with alerts on."
      />
      {canPost ? (
        <form className="announcement-composer" data-testid="announcement-composer" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="announcement-title">Title</label>
              <input
                id="announcement-title"
                data-testid="announcement-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="field full">
              <label htmlFor="announcement-body">Announcement</label>
              <textarea
                id="announcement-body"
                data-testid="announcement-body"
                rows={3}
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="announcement-priority">Priority</label>
              <select
                id="announcement-priority"
                data-testid="announcement-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value as 'normal' | 'urgent')}
              >
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          {allowAttachments ? (
            <label className="btn btn-ghost btn-small">
              Attach file
              <input
                type="file"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file || file.size > 500_000) return
                  const reader = new FileReader()
                  reader.onload = () =>
                    setAttachments((current) => [
                      ...current,
                      { name: file.name, mime: file.type || 'application/octet-stream', dataUrl: String(reader.result || '') },
                    ])
                  reader.readAsDataURL(file)
                }}
              />
            </label>
          ) : null}
          <div className="form-actions">
            <button className="btn btn-primary" type="submit" data-testid="post-announcement">
              Post announcement
            </button>
          </div>
        </form>
      ) : null}
      <div className="dash-preview dash-announcements">
        {items.map((item) => (
          <article key={item.id} className={`announcement-card${item.pinned ? ' pinned' : ''}`}>
            {item.pinned ? <span className="announcement-badge pin">Pinned</span> : null}
            {item.priority === 'urgent' ? <span className="announcement-badge urgent">Urgent</span> : null}
            <strong>{item.title}</strong>
            <ClampedText text={item.body} lines={3} />
            {(item.attachments ?? []).map((file) => (
              <p key={file.name}>
                {file.mime.startsWith('image/') ? <img src={file.dataUrl} alt={file.name} style={{ maxWidth: '100%' }} /> : <a href={file.dataUrl} download={file.name}>{file.name}</a>}
              </p>
            ))}
            {item.emailAlertStatus ? (
              <p className="email-alert-feedback" data-testid={`announcement-email-${item.id}`}>
                {item.emailAlertStatus}
              </p>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  )
}
