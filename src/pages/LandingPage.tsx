import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AgencyCalculator from '../components/AgencyCalculator'
import BrandMark from '../components/BrandMark'
import Modal from '../components/Modal'
import { createSeedState, LEAD_STORAGE_KEY, SAMPLE_DATES } from '../data/sample'
import {
  FACILITY_BEDS,
  FACILITY_NAME,
  dayMetrics,
  formatHours,
  formatPpd,
} from '../lib/staffing'
import type { LeadRequest } from '../lib/types'

const FEATURES = [
  {
    title: 'Live floor and unit staffing board',
    body: 'See 1st and 2nd Floor coverage for 1st, 2nd, and 3rd shift. Half-shifts count as 0.5, so the board matches how the floor actually runs.',
  },
  {
    title: 'Instant Move Staff and Add Staff',
    body: 'Pull a CNA from 2nd Floor to cover a call-off without hunting through a broken workbook. Counts, NEED badges, and hours update the second you save.',
  },
  {
    title: 'Admin dashboard for census, PPD, and ratios',
    body: 'Census, paid hours, sample state ratios, and per-shift Regular vs Agency hours for RN, LPN, and CNA — live, not after payroll.',
  },
  {
    title: 'Built-in call-off tracker',
    body: 'Repeat call-offs group automatically, even when the name is misspelled. Patterns jump out before the same hole shows up three weekends in a row.',
  },
  {
    title: 'One-click zone sheet & master schedule PDF and Excel',
    body: 'Print a daily sheet that looks like the zone sheet or master monthly schedule nurses already use, with stacked half-shifts and shortage highlights.',
  },
  {
    title: 'Next-month rollover and live census updates',
    body: 'Roll the schedule forward, then change census for one day or every day after. PPD and floor ratios recalculate immediately.',
  },
]

const FAQS = [
  {
    q: 'Is this another generic scheduling app?',
    a: 'No. Big Shift Energy is built around the daily nursing-home grind: zone sheets and master monthly schedules, half-shifts, agency coverage, call-offs, and the PPD math surveyors ask about.',
  },
  {
    q: 'Can a floor supervisor use it on a phone?',
    a: 'Yes. Supervisors can move staff, add coverage, and log call-offs from the floor. Admins keep census controls, agency hours, PPD, and call-off analytics.',
  },
  {
    q: 'Do we have to throw out payroll?',
    a: 'No. This sits on top of the daily staffing picture. Payroll can stay where it is. The point is seeing the floor before the shift gets away from you.',
  },
  {
    q: 'What does the founding pilot include?',
    a: 'Founding facilities get 90 days free, with full white-glove setup using your schedule template and zero obligation. After that, the locked-in founding rate is $150/month for life.',
  },
  {
    q: 'What is the Early Adopter Offer?',
    a: 'The first 25 buyers pay $105/month per facility for the first 3 months, then $199/month per facility. That includes unlimited Admin and Floor Supervisor logins, live PPD and state ratios, regular vs. agency hours, the call-off tracker, and one-click daily zone sheet and master schedule PDFs.',
  },
  {
    q: 'Do you discount multi-building groups?',
    a: 'Yes. Buildings with 2 or more facilities get a lifetime multi-building discount. For example, 2 facilities are $225/month total instead of $300, saving $75/month for life, with scaled lifetime discounts for 3+ buildings.',
  },
  {
    q: 'Is the live demo using real resident or staff data?',
    a: 'No. The demo uses Oakridge Meadows, a fictional 96-bed building, and invented sample names only.',
  },
]

const emptyLead = {
  name: '',
  role: 'DON',
  facilityName: '',
  bedCount: '',
  contact: '',
}

export default function LandingPage() {
  const [walkthroughOpen, setWalkthroughOpen] = useState(false)
  const preview = useMemo(() => {
    const seed = createSeedState()
    const date = SAMPLE_DATES[0].iso
    return dayMetrics(seed.assignments, date, seed.censusByDate[date], '1')
  }, [])

  return (
    <div>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link className="brand" to="/">
            <BrandMark />
            <span>
              Big Shift Energy
              <small>Built on the floor. Ready for state survey.</small>
            </span>
          </Link>
          <nav className="nav-links" aria-label="Primary">
            <a href="#calculator">Savings</a>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
            <Link className="btn btn-ghost btn-small" to="/demo">
              Live demo
            </Link>
            <button className="btn btn-primary btn-small" type="button" onClick={() => setWalkthroughOpen(true)}>
              Book a walkthrough
            </button>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="wrap hero-grid">
            <div>
              <p className="eyebrow">For NHAs, DONs, ADONs, and schedulers</p>
              <h1>
                Ditch the Excel zone sheets{' '}
                <br className="hero-break" />
                &amp; master schedules.
                <br />
                Run every shift with <span className="nowrap">Big Shift Energy.</span>
              </h1>
              <p className="hero-copy">
                Live floor-by-floor RN/LPN/CNA staffing, instant PPD & state ratio math, agency-hour tracking,
                call-off logs, and one-click daily zone sheets or master monthly schedules — built by a real
                long-term care nurse leader.
              </p>
              <div className="hero-actions">
                <Link className="btn btn-primary" to="/demo">
                  Try Live Interactive Demo
                </Link>
                <button className="btn btn-navy" type="button" onClick={() => setWalkthroughOpen(true)}>
                  Book a 15-Min Walkthrough
                </button>
              </div>
              <p className="hero-note">
                Founding facilities: free for 90 days, then $150/month for life. No login gate on the demo — open it,
                click around, and reset whenever you want.
              </p>
            </div>

            <aside className="preview-card" aria-label="Sample daily staffing snapshot">
              <div className="preview-top">
                <div>
                  <p className="preview-kicker">Sample building</p>
                  <strong>{FACILITY_NAME}</strong>
                  <p className="muted">
                    {FACILITY_BEDS} beds · 1st & 2nd Floor · Mon Dec 21
                  </p>
                </div>
                <span className="tag">White-label demo</span>
              </div>
              <div className="preview-stats">
                <div className="stat-tile">
                  <span>Census</span>
                  <strong>{preview.census}</strong>
                </div>
                <div className="stat-tile">
                  <span>Live PPD</span>
                  <strong>{formatPpd(preview.ppd)}</strong>
                </div>
                <div className="stat-tile">
                  <span>Agency hours</span>
                  <strong>{formatHours(preview.agencyHours)}</strong>
                </div>
              </div>
              <div className="preview-rows">
                <div className="preview-row">
                  <span>Regular hours today</span>
                  <strong>{formatHours(preview.regularHours)}</strong>
                </div>
                <div className="preview-row">
                  <span>Agency hours today</span>
                  <strong>{formatHours(preview.agencyHours)}</strong>
                </div>
                {preview.floors.map((floor) => (
                  <div className="preview-row" key={floor.floor}>
                    <span>
                      {floor.floor} · 1st shift CNA {floor.scheduled.CNA.toFixed(1)}
                    </span>
                    <strong className={floor.need.CNA > 0 ? 'status-short' : 'status-ok'}>
                      {floor.need.CNA > 0 ? `NEED ${floor.need.CNA.toFixed(1)}` : 'Covered'}
                    </strong>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </section>

        <AgencyCalculator />

        <section className="section" id="problem">
          <div className="wrap">
            <p className="eyebrow">The real-world problem</p>
            <h2>The binder is full. The floor is still short.</h2>
            <p className="section-lead">
              DONs and NHAs do not need another dashboard that looks pretty in a sales deck. They need the shift
              to hold, the agency bill to stop surprising payroll, and the numbers to be ready before survey walks in.
            </p>
            <div className="card-grid">
              <article className="problem-card">
                <h3>Excel and paper binder chaos</h3>
                <p>
                  Zone sheets and master monthly schedules live in a workbook nobody trusts, a printed binder, and
                  three text threads. One moved CNA and the formulas are already wrong.
                </p>
              </article>
              <article className="problem-card">
                <h3>Runaway agency spend you only see after payroll</h3>
                <p>
                  Agency hours hide in the daily scramble. By the time the invoice lands, the month is already gone.
                </p>
              </article>
              <article className="problem-card">
                <h3>State PPD and ratio stress on every shift</h3>
                <p>
                  Census moved, a half-shift called off, and now nobody can say whether the building is actually
                  covered. That is a bad feeling at 6:40 AM.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="features">
          <div className="wrap">
            <p className="eyebrow">Core features</p>
            <h2>Six things the floor actually uses.</h2>
            <p className="section-lead">
              Every feature maps to a real task: covering a hole, counting a half-shift, printing tomorrow’s zone
              sheet or master schedule, or answering “what is our PPD right now?”
            </p>
            <div className="feature-grid">
              {FEATURES.map((feature, index) => (
                <article className="feature-card" key={feature.title}>
                  <p className="feature-index">0{index + 1}</p>
                  <h3>{feature.title}</h3>
                  <p>{feature.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="compare">
          <div className="wrap">
            <p className="eyebrow">Before vs. after</p>
            <h2>Same floor. Completely different morning.</h2>
            <div className="compare-grid">
              <article className="compare-card before">
                <p className="compare-kicker">Before</p>
                <h3>Excel, binders, and guesswork</h3>
                <ul>
                  <li>Excel zone sheets or master monthly schedules with formulas that break after one move</li>
                  <li>Call-off binders and text threads nobody can audit</li>
                  <li>Manual PPD math after the shift is already short</li>
                  <li>Surprise agency bills that show up after payroll</li>
                </ul>
              </article>
              <article className="compare-card after">
                <p className="compare-kicker">After</p>
                <h3>Big Shift Energy on the floor</h3>
                <ul>
                  <li>Live census and PPD, recalculated as the day changes</li>
                  <li>Instant call-off tracking with repeat names grouped</li>
                  <li>Agency hours visible by role and by shift</li>
                  <li>1-click daily PDF and Excel zone sheets or master schedules</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="pricing">
          <div className="wrap">
            <p className="eyebrow">Transparent pricing</p>
            <h2>Simple enough to explain in a hallway.</h2>
            <p className="section-lead">
              Approachable numbers an independent Administrator or DON can approve. Founding spots, an early-adopter
              ramp, or a lifetime multi-building discount.
            </p>
            <div className="price-grid">
              <article className="price-card featured">
                <p className="spotlight-badge">Only 5 Founding Spots — Free for 90 Days</p>
                <h3>Founding Facilities</h3>
                <p className="price-kicker">Limited pilot spots</p>
                <p className="price">Free for 90 days</p>
                <p>Then $150/month for life — locked-in founding rate.</p>
                <ul>
                  <li>Full white-glove setup using your schedule template</li>
                  <li>Zero obligation</li>
                  <li>Same live board, PPD math, and zone sheets &amp; master monthly schedules</li>
                  <li>Built for the first buildings willing to run it on the floor</li>
                </ul>
                <a className="btn btn-primary" href="#contact">
                  Claim a founding spot
                </a>
              </article>
              <article className="price-card">
                <h3>Early Adopter Offer</h3>
                <p className="price-kicker">First 25 buyers</p>
                <p className="price">$105/mo</p>
                <p>First 3 months per facility, then $199/month per facility.</p>
                <ul>
                  <li>Unlimited Admin and Floor Supervisor logins</li>
                  <li>Live PPD and state ratios</li>
                  <li>Regular vs. agency hours breakdown</li>
                  <li>Call-off tracker and one-click daily zone sheet &amp; master schedule PDFs</li>
                </ul>
                <button className="btn btn-navy" type="button" onClick={() => setWalkthroughOpen(true)}>
                  Talk through a building
                </button>
              </article>
              <article className="price-card">
                <h3>Multi-Facility Lifetime Discount</h3>
                <p className="price-kicker">2+ buildings</p>
                <p className="price">$225/mo</p>
                <p>2 facilities for $225/month total, instead of $300 — saving $75/month for life.</p>
                <ul>
                  <li>Lifetime multi-building discount</li>
                  <li>Scaled lifetime discounts for 3+ buildings</li>
                  <li>Same floor tools in every building</li>
                  <li>Pricing that stays easy to audit</li>
                </ul>
                <button className="btn btn-ghost" type="button" onClick={() => setWalkthroughOpen(true)}>
                  Ask about multiple buildings
                </button>
              </article>
            </div>
          </div>
        </section>

        <section className="section founder">
          <div className="wrap founder-grid">
            <div>
              <p className="eyebrow" style={{ color: '#3ec6b8' }}>
                Built on the floor by an LTC nurse leader
              </p>
              <h2>Built for 6 AM call-off chaos and state survey readiness.</h2>
              <p className="section-lead">
                Big Shift Energy was built by a long-term care nurse leader who has stood on a skilled nursing floor
                when the 6 AM call-offs hit, the half-shifts do not line up, and survey can walk in before lunch. The
                job was never a prettier spreadsheet. The job was knowing, in one look, who is on which unit, whether
                PPD holds, and how many agency hours the building is burning before payroll finds out.
              </p>
            </div>
            <div className="founder-points">
              <div>Half-shifts count as 0.5 because that is how the floor actually staffs.</div>
              <div>Agency hours sit next to regular hours, by role and by shift, while the day is still happening.</div>
              <div>The zone sheet or master schedule prints like the paper nurses already trust, with shortages marked in plain sight.</div>
            </div>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="wrap">
            <p className="eyebrow">FAQ</p>
            <h2>Straight answers before the walkthrough.</h2>
            <div className="faq-list">
              {FAQS.map((item) => (
                <article className="faq-item" key={item.q}>
                  <h3>{item.q}</h3>
                  <p>{item.a}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="contact">
          <div className="wrap">
            <p className="eyebrow">Book a demo or founding pilot</p>
            <h2>Tell us about the building. We will keep it practical.</h2>
            <div className="contact-grid">
              <div>
                <p className="section-lead">
                  Founding facilities run free for 90 days, then $150/month for life. Share the role, bed count, and
                  best contact. This form stores the request on this device and gives you a mail fallback, so it works
                  even before a live inbox is connected.
                </p>
              </div>
              <LeadForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <div className="brand">
            <BrandMark size={32} />
            <span>
              Big Shift Energy
              <small>Built on the floor. Ready for state survey.</small>
            </span>
          </div>
          <p>Sample demo data only. Oakridge Meadows is a fictional facility.</p>
        </div>
      </footer>

      <div className="mobile-cta">
        <Link className="btn btn-primary" to="/demo">
          Try demo
        </Link>
        <button className="btn btn-navy" type="button" onClick={() => setWalkthroughOpen(true)}>
          Book walkthrough
        </button>
      </div>

      {walkthroughOpen ? (
        <Modal title="Book a 15-min walkthrough" onClose={() => setWalkthroughOpen(false)}>
          <p className="muted" style={{ margin: '12px 0 16px' }}>
            A short working session for NHAs, DONs, ADONs, and schedulers. Founding facilities: free for 90 days, then
            $150/month for life.
          </p>
          <LeadForm compact onDone={() => undefined} />
        </Modal>
      ) : null}
    </div>
  )
}

function LeadForm({ compact = false, onDone }: { compact?: boolean; onDone?: () => void }) {
  const [form, setForm] = useState(emptyLead)
  const [submitted, setSubmitted] = useState<LeadRequest | null>(null)

  function update(field: keyof typeof emptyLead, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const request: LeadRequest = {
      id: `lead-${Date.now()}`,
      ...form,
      createdAt: new Date().toISOString(),
    }
    const existing = readLeads()
    localStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify([request, ...existing]))
    setSubmitted(request)
    onDone?.()
  }

  if (submitted) {
    const mailto = buildMailto(submitted)
    return (
      <div className={`confirm-box${compact ? '' : ' form-card'}`}>
        <h3>Request saved.</h3>
        <p>
          Thanks, {submitted.name}. We have the {submitted.role} request for {submitted.facilityName} on this
          device. If you want a copy in your inbox, use the mail fallback below.
        </p>
        <div className="form-actions">
          <a className="btn btn-primary" href={mailto}>
            Open mail fallback
          </a>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              setSubmitted(null)
              setForm(emptyLead)
            }}
          >
            Send another
          </button>
        </div>
      </div>
    )
  }

  return (
    <form className={compact ? undefined : 'panel form-card'} onSubmit={handleSubmit}>
      <div className="form-grid">
        <div className="field">
          <label htmlFor={compact ? 'modal-name' : 'name'}>Name</label>
          <input
            id={compact ? 'modal-name' : 'name'}
            required
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={compact ? 'modal-role' : 'role'}>Role</label>
          <select
            id={compact ? 'modal-role' : 'role'}
            value={form.role}
            onChange={(event) => update('role', event.target.value)}
          >
            <option>DON</option>
            <option>ADON</option>
            <option>Administrator</option>
            <option>Scheduler</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={compact ? 'modal-facility' : 'facility'}>Facility Name</label>
          <input
            id={compact ? 'modal-facility' : 'facility'}
            required
            value={form.facilityName}
            onChange={(event) => update('facilityName', event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={compact ? 'modal-beds' : 'beds'}>Bed Count</label>
          <input
            id={compact ? 'modal-beds' : 'beds'}
            required
            inputMode="numeric"
            value={form.bedCount}
            onChange={(event) => update('bedCount', event.target.value)}
          />
        </div>
        <div className="field full">
          <label htmlFor={compact ? 'modal-contact' : 'contact'}>Email / Phone</label>
          <input
            id={compact ? 'modal-contact' : 'contact'}
            required
            value={form.contact}
            onChange={(event) => update('contact', event.target.value)}
          />
        </div>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit">
          Request a founding spot
        </button>
      </div>
    </form>
  )
}

function readLeads(): LeadRequest[] {
  try {
    const raw = localStorage.getItem(LEAD_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as LeadRequest[]) : []
  } catch {
    return []
  }
}

function buildMailto(request: LeadRequest): string {
  const subject = encodeURIComponent(`Big Shift Energy walkthrough: ${request.facilityName}`)
  const body = encodeURIComponent(
    [
      `Name: ${request.name}`,
      `Role: ${request.role}`,
      `Facility: ${request.facilityName}`,
      `Bed count: ${request.bedCount}`,
      `Contact: ${request.contact}`,
    ].join('\n'),
  )
  return `mailto:?subject=${subject}&body=${body}`
}
