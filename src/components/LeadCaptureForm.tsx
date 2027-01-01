import { useId, useState, type FormEvent } from 'react'
import {
  DEFAULT_LEAD_INTEREST,
  DEMO_LEAD_INTERESTS,
  DEMO_MULTI_FACILITY_INTEREST,
  LEAD_INTERESTS,
  LEAD_ROLES,
  LEAD_FAILURE_MESSAGE,
  MULTI_FACILITY_LEAD_INTEREST,
  buildLeadMailto,
  emptyLeadForm,
  leadSubmitErrorMessage,
  submitLead,
  validateLeadForm,
  type LeadFieldErrors,
  type LeadFormValues,
  type LeadInterest,
} from '../lib/leads'

type SubmitState = 'idle' | 'sending' | 'success' | 'error'

interface LeadCaptureFormProps {
  defaultInterest?: LeadInterest
  idPrefix?: string
  variant?: 'modal' | 'page'
  hidePricing?: boolean
}

function demoSafeInterest(interest: LeadInterest): string {
  if (interest === MULTI_FACILITY_LEAD_INTEREST) return DEMO_MULTI_FACILITY_INTEREST
  if ((DEMO_LEAD_INTERESTS as readonly string[]).includes(interest)) return interest
  return DEFAULT_LEAD_INTEREST
}

export default function LeadCaptureForm({
  defaultInterest = 'Personalized walkthrough',
  idPrefix,
  variant = 'modal',
  hidePricing = false,
}: LeadCaptureFormProps) {
  const reactId = useId()
  const prefix = idPrefix ?? `lead-${reactId.replace(/:/g, '')}`
  const resolvedInterest = hidePricing ? demoSafeInterest(defaultInterest) : defaultInterest
  const interestOptions = hidePricing ? DEMO_LEAD_INTERESTS : LEAD_INTERESTS
  const [form, setForm] = useState<LeadFormValues>(() => emptyLeadForm(resolvedInterest))
  const [errors, setErrors] = useState<LeadFieldErrors>({})
  const [status, setStatus] = useState<SubmitState>('idle')
  const [mailto, setMailto] = useState('')
  const [errorMessage, setErrorMessage] = useState(LEAD_FAILURE_MESSAGE)
  const source = variant === 'page' ? 'Landing page contact form' : 'Walkthrough modal'

  function update<K extends keyof LeadFormValues>(field: K, value: LeadFormValues[K]) {
    setForm((current) => ({ ...current, [field]: value }))
    if (field in errors) {
      setErrors((current) => ({ ...current, [field]: undefined }))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateLeadForm(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    if (form.honey.trim()) {
      setStatus('success')
      return
    }

    setStatus('sending')
    try {
      await submitLead(form, source)
      setStatus('success')
    } catch (error) {
      setMailto(buildLeadMailto(form))
      setErrorMessage(leadSubmitErrorMessage(error))
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className={`confirm-box${variant === 'page' ? ' form-card' : ''}`} data-testid="lead-success">
        <h3>Got it — we'll reach out within one business day to set up your 15-minute walkthrough.</h3>
        <p>
          Thanks, {form.fullName.trim()}. We have the request for {form.facilityName.trim()} and will follow up at{' '}
          {form.workEmail.trim()}.
        </p>
      </div>
    )
  }

  return (
    <form
      className={variant === 'page' ? 'panel form-card' : 'lead-form'}
      onSubmit={handleSubmit}
      noValidate
      data-testid="lead-form"
    >
      <div className="honey-field" aria-hidden="true">
        <label htmlFor={`${prefix}-company`}>Company</label>
        <input
          id={`${prefix}-company`}
          name="botcheck"
          tabIndex={-1}
          autoComplete="off"
          value={form.honey}
          onChange={(event) => update('honey', event.target.value)}
        />
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${prefix}-name`}>Full Name</label>
          <input
            id={`${prefix}-name`}
            name="name"
            autoComplete="name"
            required
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? `${prefix}-name-error` : undefined}
            value={form.fullName}
            onChange={(event) => update('fullName', event.target.value)}
          />
          {errors.fullName ? (
            <p className="field-error" id={`${prefix}-name-error`}>
              {errors.fullName}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor={`${prefix}-role`}>Professional Role</label>
          <select
            id={`${prefix}-role`}
            name="role"
            required
            aria-invalid={Boolean(errors.role)}
            aria-describedby={errors.role ? `${prefix}-role-error` : undefined}
            value={form.role}
            onChange={(event) => update('role', event.target.value)}
          >
            <option value="">Select a role</option>
            {LEAD_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
          {errors.role ? (
            <p className="field-error" id={`${prefix}-role-error`}>
              {errors.role}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor={`${prefix}-facility`}>Facility Name</label>
          <input
            id={`${prefix}-facility`}
            name="facility"
            autoComplete="organization"
            required
            aria-invalid={Boolean(errors.facilityName)}
            aria-describedby={errors.facilityName ? `${prefix}-facility-error` : undefined}
            value={form.facilityName}
            onChange={(event) => update('facilityName', event.target.value)}
          />
          {errors.facilityName ? (
            <p className="field-error" id={`${prefix}-facility-error`}>
              {errors.facilityName}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor={`${prefix}-beds`}>Approximate Bed Count</label>
          <input
            id={`${prefix}-beds`}
            name="bedCount"
            placeholder="80–120 beds"
            value={form.bedCount}
            onChange={(event) => update('bedCount', event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor={`${prefix}-email`}>Work Email</label>
          <input
            id={`${prefix}-email`}
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={Boolean(errors.workEmail)}
            aria-describedby={errors.workEmail ? `${prefix}-email-error` : undefined}
            value={form.workEmail}
            onChange={(event) => update('workEmail', event.target.value)}
          />
          {errors.workEmail ? (
            <p className="field-error" id={`${prefix}-email-error`}>
              {errors.workEmail}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor={`${prefix}-phone`}>Phone Number</label>
          <input
            id={`${prefix}-phone`}
            name="phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
          />
        </div>

        <div className="field full">
          <label htmlFor={`${prefix}-interest`}>Area of Interest</label>
          <select
            id={`${prefix}-interest`}
            name="interest"
            required
            data-testid="lead-interest"
            aria-invalid={Boolean(errors.interest)}
            value={form.interest}
            onChange={(event) => update('interest', event.target.value)}
          >
            {interestOptions.map((interest) => (
              <option key={interest} value={interest}>
                {interest}
              </option>
            ))}
          </select>
        </div>

        <div className="field full">
          <label htmlFor={`${prefix}-note`}>Optional Message</label>
          <textarea
            id={`${prefix}-note`}
            name="message"
            rows={3}
            placeholder="Biggest staffing headache right now or a preferred time for a 15-minute call"
            value={form.note}
            onChange={(event) => update('note', event.target.value)}
          />
        </div>
      </div>

      {status === 'error' ? (
        <div className="form-error" data-testid="lead-error" role="alert">
          <p>{errorMessage}</p>
          <a className="btn btn-navy" href={mailto} data-testid="lead-mailto">
            Open email fallback
          </a>
        </div>
      ) : null}

      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={status === 'sending'} data-testid="lead-submit">
          {status === 'sending' ? 'Sending…' : 'Send request'}
        </button>
      </div>
    </form>
  )
}
