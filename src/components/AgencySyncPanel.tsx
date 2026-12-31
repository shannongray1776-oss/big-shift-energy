import { AGENCIES, agencyPortalLabel } from '../lib/coverage'
import { SHIFTS, shiftLabel } from '../lib/staffing'
import type {
  AgencyName,
  AgencyPost,
  AgencySyncEvent,
  NeedSlot,
  ShiftBufferConfig,
  ShiftId,
} from '../lib/types'
import Modal from './Modal'

function formatStamp(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function AgencySyncPanel({
  date,
  needs,
  posts,
  buffers,
  log,
  onClose,
  onToggleBuffer,
  onPostNeed,
  onPostOpenDay,
  onRunSync,
  onSimulatePickup,
  onCancelPost,
}: {
  date: string
  needs: NeedSlot[]
  posts: AgencyPost[]
  buffers: Record<ShiftId, ShiftBufferConfig>
  log: AgencySyncEvent[]
  onClose: () => void
  onToggleBuffer: (shift: ShiftId, enabled: boolean) => void
  onPostNeed: (slot: NeedSlot, agencies: AgencyName[]) => void
  onPostOpenDay: (agencies: AgencyName[]) => void
  onRunSync: () => void
  onSimulatePickup: (postId: string) => void
  onCancelPost: (postId: string) => void
}) {
  const dayPosts = posts
    .filter((post) => post.date === date)
    .sort((a, b) => Number(a.buffer) - Number(b.buffer) || a.agency.localeCompare(b.agency) || a.role.localeCompare(b.role))
  const needPosts = dayPosts.filter((post) => !post.buffer)
  const bufferPosts = dayPosts.filter((post) => post.buffer)
  const openPosts = dayPosts.filter((post) => post.status === 'open')

  return (
    <Modal title="Agency Sync · your agency staffing portals" onClose={onClose} wide>
      <div className="agency-sync" data-testid="agency-sync-panel">
        <p className="muted">
          One-click posting for open NEED shifts, with standing call-off buffers and a live hourly pickup and
          cancellation sync. Duplicate open requests cancel automatically once the shift is covered.
        </p>

        <div className="agency-sync-actions">
          <button className="btn btn-primary btn-small" type="button" data-testid="post-open-both" onClick={() => onPostOpenDay(['AllShifts', 'Eshyft'])}>
            Post open shifts to both
          </button>
          <button className="btn btn-ghost btn-small" type="button" onClick={() => onPostOpenDay(['AllShifts'])}>
            Post to {agencyPortalLabel('AllShifts')}
          </button>
          <button className="btn btn-ghost btn-small" type="button" onClick={() => onPostOpenDay(['Eshyft'])}>
            Post to {agencyPortalLabel('Eshyft')}
          </button>
          <button className="btn btn-ghost btn-small" type="button" data-testid="run-hourly-sync" onClick={onRunSync}>
            Run hourly sync
          </button>
        </div>

        <section>
          <h3>Hourly pickup and cancellation sync</h3>
          <ol className="sync-log" data-testid="agency-sync-log">
            {log.slice(0, 8).map((event) => (
              <li key={event.id}>
                <time dateTime={event.at}>{formatStamp(event.at)}</time>
                <span>{event.message}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h3>Standing call-off buffers</h3>
          <p className="muted">Default +1 LPN and +2 CNAs per shift. Toggle a shift off to hold those extra agency requests.</p>
          <div className="buffer-grid">
            {SHIFTS.map((item) => {
              const buffer = buffers[item.id]
              return (
                <label className="buffer-card" key={item.id}>
                  <input
                    type="checkbox"
                    checked={buffer.enabled}
                    data-testid={`buffer-toggle-${item.id}`}
                    onChange={(event) => onToggleBuffer(item.id, event.target.checked)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <small>
                      +{buffer.lpn} LPN · +{buffer.cna} CNA
                    </small>
                  </span>
                </label>
              )
            })}
          </div>
        </section>

        <section>
          <h3>Open NEED shifts today</h3>
          {needs.length === 0 ? (
            <p className="muted">No building-minimum NEED rows on this day.</p>
          ) : (
            <ul className="agency-need-list">
              {needs.map((slot) => (
                <li key={slot.id}>
                  <span>
                    {slot.detail ?? `${slot.role} · ${slot.zone} · ${shiftLabel(slot.shift)} · ${slot.timeLabel}`}
                  </span>
                  <span className="agency-need-actions">
                    {AGENCIES.map((agency) => (
                      <button
                        key={agency}
                        className="btn btn-ghost btn-tiny"
                        type="button"
                        onClick={() => onPostNeed(slot, [agency])}
                      >
                        {agencyPortalLabel(agency)}
                      </button>
                    ))}
                    <button className="btn btn-primary btn-tiny" type="button" onClick={() => onPostNeed(slot, ['AllShifts', 'Eshyft'])}>
                      Both
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3>Posted NEED requests</h3>
          {needPosts.length === 0 ? (
            <p className="muted">No agency portal NEED posts for this day yet.</p>
          ) : (
            <ul className="agency-post-list">
              {needPosts.map((post) => (
                <li key={post.id} className={`agency-post ${post.status}`}>
                  <div>
                    <strong>
                      {agencyPortalLabel(post.agency)} · {post.role}
                    </strong>
                    <p className="muted">
                      {shiftLabel(post.shift)} · {post.timeLabel} · {post.zone} · {post.status}
                      {post.filledBy ? ` · ${post.filledBy}` : ''}
                      {post.canceledReason ? ` · ${post.canceledReason}` : ''}
                    </p>
                  </div>
                  {post.status === 'open' ? (
                    <span className="agency-need-actions">
                      <button
                        className="btn btn-primary btn-tiny"
                        type="button"
                        data-testid={`simulate-pickup-${post.agency}`}
                        onClick={() => onSimulatePickup(post.id)}
                      >
                        Simulate pickup
                      </button>
                      <button className="btn btn-ghost btn-tiny" type="button" onClick={() => onCancelPost(post.id)}>
                        Cancel
                      </button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3>Standing buffer requests</h3>
          <p className="muted">
            Buffer pickups add extra coverage. They do not cancel a NEED request unless that hole is actually filled.
          </p>
          {bufferPosts.length === 0 ? (
            <p className="muted">No standing buffer requests posted for this day.</p>
          ) : (
            <ul className="agency-post-list">
              {bufferPosts.map((post) => (
                <li key={post.id} className={`agency-post ${post.status}`}>
                  <div>
                    <strong>
                      {agencyPortalLabel(post.agency)} · {post.role} buffer
                    </strong>
                    <p className="muted">
                      {shiftLabel(post.shift)} · {post.timeLabel} · {post.status}
                      {post.filledBy ? ` · ${post.filledBy}` : ''}
                      {post.canceledReason ? ` · ${post.canceledReason}` : ''}
                    </p>
                  </div>
                  {post.status === 'open' ? (
                    <span className="agency-need-actions">
                      <button
                        className="btn btn-ghost btn-tiny"
                        type="button"
                        data-testid={`simulate-buffer-pickup-${post.agency}`}
                        onClick={() => onSimulatePickup(post.id)}
                      >
                        Simulate pickup
                      </button>
                      <button className="btn btn-ghost btn-tiny" type="button" onClick={() => onCancelPost(post.id)}>
                        Cancel
                      </button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <p className="muted">{openPosts.length} open agency request{openPosts.length === 1 ? '' : 's'} on this day.</p>
        </section>
      </div>
    </Modal>
  )
}
