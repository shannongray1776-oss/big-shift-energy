import { useState } from 'react'
import {
  previewAnnouncementEmail,
  previewNeedEmail,
  type EmailDeliveryResult,
} from '../lib/emailAlerts'
import SignaturePad from './SignaturePad'

export default function EmailAlertsSheet({
  email,
  enabled,
  lastDelivery,
  onToggle,
  onSaveEmail,
  onClose,
  savedSignature = '',
  signerName = '',
  onSaveSignature,
}: {
  email: string
  enabled: boolean
  lastDelivery: EmailDeliveryResult | null
  onToggle: () => void
  onSaveEmail?: (email: string) => void
  onClose: () => void
  savedSignature?: string
  signerName?: string
  onSaveSignature?: (png: string) => void
}) {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const [preview, setPreview] = useState<'need' | 'announcement' | null>(null)
  const [emailDraft, setEmailDraft] = useState(email)
  const [emailError, setEmailError] = useState('')
  const [signatureDraft, setSignatureDraft] = useState('')
  const previewEmail = preview === 'announcement' ? previewAnnouncementEmail(origin) : previewNeedEmail(origin)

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
            {onSaveEmail ? (
              <div className="account-email-edit">
                <label>
                  My Account email
                  <input
                    type="email"
                    data-testid="account-email-input"
                    value={emailDraft}
                    placeholder="name@example.com"
                    onChange={(event) => setEmailDraft(event.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  data-testid="account-email-save"
                  onClick={() => {
                    try {
                      onSaveEmail(emailDraft)
                      setEmailError('')
                    } catch (error) {
                      setEmailError(error instanceof Error ? error.message : 'Could not save that email.')
                    }
                  }}
                >
                  Save email
                </button>
                {emailError ? <p className="muted">{emailError}</p> : null}
              </div>
            ) : null}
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
        {onSaveSignature ? (
          <section className="panel" data-testid="signature-settings">
            <h3>Approval signature</h3>
            <p className="muted">Saved on this account and applied when you sign a PTO approval.</p>
            {savedSignature ? <img className="signature-preview" src={savedSignature} alt="Saved signature" /> : null}
            <SignaturePad defaultName={signerName} onChange={(png) => setSignatureDraft(png)} />
            <button
              className="btn btn-navy btn-small"
              type="button"
              data-testid="signature-save"
              disabled={!signatureDraft}
              onClick={() => onSaveSignature(signatureDraft)}
            >
              Save signature
            </button>
          </section>
        ) : null}
        {lastDelivery ? (
          <p className="email-alert-feedback" data-testid="email-alert-status">
            {lastDelivery.feedback}
          </p>
        ) : (
          <p className="muted">Demo delivery is simulated on this page. No mail leaves the browser.</p>
        )}
        <section className="email-preview-panel" data-testid="email-preview-panel">
          <strong>Branded email previews</strong>
          <p className="muted">See the Big Shift Energy Open Shift NEED and Announcement templates.</p>
          <div className="email-preview-actions">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              data-testid="preview-need-email"
              onClick={() => setPreview('need')}
            >
              Preview NEED email
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              data-testid="preview-announcement-email"
              onClick={() => setPreview('announcement')}
            >
              Preview announcement email
            </button>
          </div>
          {preview ? (
            <div className="email-preview-frame-wrap" data-testid="email-preview-frame">
              <p className="email-preview-subject">{previewEmail.subject}</p>
              <iframe title={`${preview} email preview`} className="email-preview-frame" srcDoc={previewEmail.html} />
              <pre className="email-preview-text">{previewEmail.text}</pre>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
