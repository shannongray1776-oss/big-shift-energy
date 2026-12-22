import { useState } from 'react'
import { Link } from 'react-router-dom'
import AgencyCalculator from '../components/AgencyCalculator'
import BrandMark from '../components/BrandMark'
import LeadCaptureForm from '../components/LeadCaptureForm'
import ProductPreview from '../components/ProductPreview'
import WalkthroughModal from '../components/WalkthroughModal'
import {
  DEFAULT_LEAD_INTEREST,
  EARLY_ADOPTER_LEAD_INTEREST,
  FOUNDING_LEAD_INTEREST,
  MULTI_FACILITY_LEAD_INTEREST,
  type LeadInterest,
} from '../lib/leads'

const FEATURES = [
  {
    title: 'Live 3-shift board with House RN rules',
    body: 'See House RN, 1st Floor, and 2nd Floor coverage for 1st, 2nd, and Night Shift. Half-shifts count as 0.5, and a NEED appears only when minimums are missed.',
  },
  {
    title: 'Call Off, NCNS, and Cancel without losing the row',
    body: 'Mark the absence, keep the name on the sheet, and let minimums decide whether a NEED opens. Restore puts the nurse back on the floor.',
  },
  {
    title: 'Census, extra hours, and live PPD',
    body: 'Update today’s census or log extra regular, agency, or facility hours. PPD recalculates immediately without rewriting historical days.',
  },
  {
    title: 'Built-in call-off tracker',
    body: 'Repeat call-offs and NCNS events group automatically, even when the name is misspelled. Patterns jump out before the same hole shows up three weekends in a row.',
  },
  {
    title: 'One-click Zones PDF and sheet export',
    body: 'Print a daily sheet that looks like the Zones workbook nurses already use, with House RN, paired half-shifts, and shortages marked only when minimums fail.',
  },
  {
    title: 'Admin team chat beside the live schedule',
    body: 'ADONs, schedulers, regional directors, and RN supervisors can hand off call-offs and agency fills in the same workspace as the board.',
  },
]

const FAQS = [
  {
    q: 'Is this another generic scheduling app?',
    a: 'No. Big Shift Energy is built around the daily nursing-home grind: zone sheets and master monthly schedules, half-shifts, agency coverage, call-offs, and the PPD math surveyors ask about.',
  },
  {
    q: 'Can a floor supervisor use it on a phone?',
    a: 'Yes. Supervisors can move staff, add coverage, and log call-offs from the floor. Admins keep census controls, agency hours, PPD, call-off analytics, and team chat.',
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

export default function LandingPage() {
  const [leadInterest, setLeadInterest] = useState<LeadInterest | null>(null)

  function openLead(interest: LeadInterest) {
    setLeadInterest(interest)
  }

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link className="brand" to="/">
            <BrandMark size={27} />
            <span>Big Shift Energy</span>
          </Link>
          <nav className="nav-links" aria-label="Primary">
            <a href="#features">Features</a>
            <a href="#calculator">Savings</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
            <Link className="btn btn-ghost btn-small" to="/demo">
              Live Demo
            </Link>
            <button className="btn btn-primary btn-small" type="button" onClick={() => openLead(DEFAULT_LEAD_INTEREST)}>
              Book a Walkthrough
            </button>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="wrap">
            <p className="eyebrow">For SNF Administrators, DONs, ADONs, and Schedulers</p>
            <h1>Stop running the building from a crossed-out paper schedule.</h1>
            <p className="hero-copy">
              Missed call-offs, unpaired half-shifts, and blind PPD math should not decide whether the floor holds.
              Big Shift Energy gives nursing leadership a live House RN board, state-ratio math, and a printable Zones
              sheet before survey walks in.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/demo">
                Try Interactive Demo
              </Link>
              <button className="btn btn-ghost" type="button" onClick={() => openLead(DEFAULT_LEAD_INTEREST)}>
                Book a 15-Min Walkthrough
              </button>
            </div>
            <div className="proof-strip" aria-label="Product proof">
              <div>
                <strong>Live PPD & State Ratios</strong>
                <span>Census, hours, and coverage recalculate as the day changes.</span>
              </div>
              <div>
                <strong>Zero Missed Call-Offs</strong>
                <span>Call-offs and NCNS stay visible, grouped, and tied to minimums.</span>
              </div>
              <div>
                <strong>One-Click Zones PDF & Sheet</strong>
                <span>House RN, both floors, and three shifts on the sheet nurses already trust.</span>
              </div>
            </div>
            <ProductPreview />
          </div>
        </section>

        <AgencyCalculator />

        <section className="section" id="problem">
          <div className="wrap">
            <p className="eyebrow">Paper to live</p>
            <h2>The binder is full. The floor is still short.</h2>
            <p className="section-lead">
              Administrators and DONs do not need another dashboard that looks pretty in a sales deck. They need the
              shift to hold, the agency bill to stop surprising payroll, and the numbers to be ready before survey
              walks in.
            </p>
            <div className="card-grid">
              <article className="problem-card">
                <h3>Crossed-out paper schedules</h3>
                <p>
                  Zone sheets live in a workbook nobody trusts, a printed binder, and three text threads. One moved
                  CNA and the formulas are already wrong.
                </p>
              </article>
              <article className="problem-card">
                <h3>Missed call-offs and NCNS</h3>
                <p>
                  The hole shows up after the shift starts. By then the DON is covering the floor and nobody can say
                  whether minimums still hold.
                </p>
              </article>
              <article className="problem-card">
                <h3>Blind PPD and ratio math</h3>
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
              sheet, or answering “what is our PPD right now?”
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
                  <li>Excel zone sheets with formulas that break after one move</li>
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
                  <li>Call-off and NCNS tracking with repeat names grouped</li>
                  <li>Agency hours visible by role and by shift</li>
                  <li>One-click daily PDF and Excel zone sheets</li>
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
                <button className="btn btn-primary" type="button" onClick={() => openLead(FOUNDING_LEAD_INTEREST)}>
                  Claim a founding spot
                </button>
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
                <button className="btn btn-navy" type="button" onClick={() => openLead(EARLY_ADOPTER_LEAD_INTEREST)}>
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
                <button className="btn btn-ghost" type="button" onClick={() => openLead(MULTI_FACILITY_LEAD_INTEREST)}>
                  Ask about multiple buildings
                </button>
              </article>
            </div>
          </div>
        </section>

        <section className="section founder">
          <div className="wrap founder-grid">
            <div>
              <p className="eyebrow">Built on the floor by an LTC nurse leader</p>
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
              <div>The zone sheet prints like the paper nurses already trust, with shortages marked in plain sight.</div>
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
                  Founding facilities run free for 90 days, then $150/month for life. Share your role, facility, and
                  work email. We will reach out within one business day to set up a 15-minute walkthrough.
                </p>
              </div>
              <LeadCaptureForm idPrefix="contact" variant="page" defaultInterest={DEFAULT_LEAD_INTEREST} />
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <div className="brand">
            <BrandMark size={27} />
            <span>Big Shift Energy</span>
          </div>
          <p>Sample demo data only. Oakridge Meadows is a fictional facility.</p>
        </div>
      </footer>

      <div className="mobile-cta">
        <Link className="btn btn-primary" to="/demo">
          Try demo
        </Link>
        <button className="btn btn-ghost" type="button" onClick={() => openLead(DEFAULT_LEAD_INTEREST)}>
          Book walkthrough
        </button>
      </div>

      {leadInterest ? <WalkthroughModal interest={leadInterest} onClose={() => setLeadInterest(null)} /> : null}
    </div>
  )
}
