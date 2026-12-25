import type { EmailDeliveryResult } from '../lib/emailAlerts'

export default function EmailAlertsSheet({
  email,
  enabled,
  lastDelivery,
  onToggle,
  onClose,
}: {
  email: string
  enabled: boolean
  lastDelivery: EmailDeliveryResult | null
  onToggle: () => void
  onClose: () => void
}) {
  return (
    <div className="sheet-backdrop email-alerts-backdrop" onClick={onClose}>
      <div className="sheet email-alerts-sheet" data-testid="email-alerts-sheet" onClick={(event) => event.stopPropagation()}>
        <header>
          <div>
            <p className="dash-section-kicker">Notifications</p>
            <h2>Email Alerts</h2>
          </div>
          <button type="button" className="plain" onClick={onClose}>
            Close
          </button>
        </header>
        <section className="email-alerts-pref" data-testid="email-alerts-pref">
          <div>
            <strong>Email Alerts</strong>
            <p className="muted">
              {email
                ? `Send announcement and open-shift emails to ${email}.`
                : 'Add an email address to this account to receive announcement and open-shift emails.'}
            </p>
          </div>
          <button
            type="button"
            className={`email-alerts-toggle${enabled ? ' on' : ''}`}
            data-testid="email-alerts-toggle"
            disabled={!email}
            onClick={onToggle}
          >
            {enabled ? 'On' : 'Off'}
          </button>
        </section>
        {lastDelivery ? (
          <p className="email-alert-feedback" data-testid="email-alert-status">
            {lastDelivery.feedback}
          </p>
        ) : (
          <p className="muted">Demo delivery is simulated on this page. No mail leaves the browser.</p>
        )}
      </div>
    </div>
  )
}
