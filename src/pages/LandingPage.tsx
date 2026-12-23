import { useEffect, useState } from 'react'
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

const TABS = [
  { id: 'board', title: 'Live Board', short: 'Board', hint: 'Who is on which unit', icon: '▦' },
  { id: 'features', title: 'What It Does', short: 'Features', hint: 'Floor jobs, no fluff', icon: '✦' },
  { id: 'calculator', title: 'Agency Savings', short: 'Savings', hint: 'Two shifts, real math', icon: '$' },
  { id: 'pricing', title: 'Pricing', short: 'Pricing', hint: 'Hallway-simple numbers', icon: '#' },
  { id: 'faq', title: 'FAQ', short: 'FAQ', hint: 'Straight answers', icon: '?' },
] as const

type LandingTab = (typeof TABS)[number]['id']

const FEATURES = [
  {
    title: 'Live 3-shift board',
    body: 'House RN covers the whole building. Building minimums stay in force, and each shift header shows a live PA §211.12 ratio badge from census and scheduled staff.',
  },
  {
    title: 'Call-offs stay on the sheet',
    body: 'Call Off, NCNS, and Cancel keep the name visible. A NEED opens only when minimums drop. Restore puts the nurse back on the floor.',
  },
  {
    title: 'Half-shifts count as 0.5',
    body: 'Paired halves fill a full window and count as 0.5 FTE toward PA ratios. The board does that math so you are not adding 4-hour scraps at 6:10 AM.',
  },
  {
    title: 'Census, hours, live PPD',
    body: 'Update today’s census or log extra hours. Live PPD and the 3.20 PPD state badge recalculate now. Yesterday stays yesterday.',
  },
  {
    title: 'Monthly open shifts',
    body: 'The Monthly Calendar shows the full-month open-shift total by RN, LPN, and CNA, plus a compact breakdown on every day cell.',
  },
  {
    title: 'Urgent Need and agency sync',
    body: 'Pin an Urgent Need for internal pickup, then post leftover holes to AllShifts and Eshyft. Hourly sync cancels the duplicate once the shift is covered.',
  },
]

const FAQS = [
  {
    q: 'Is this another generic scheduling app?',
    a: 'No. It is built for the nursing-home grind: zone sheets, master monthly schedules, half-shifts, agency, call-offs, and the PPD math surveyors ask about.',
  },
  {
    q: 'Can a floor supervisor use it on a phone?',
    a: 'Yes. Supervisors can move staff, add coverage, and log call-offs from the floor. Admins keep census, agency hours, PPD, the Call-Off Log, and team chat.',
  },
  {
    q: 'Do we have to throw out payroll?',
    a: 'No. Payroll can stay where it is. This is the live floor picture, before the shift gets away from you.',
  },
  {
    q: 'What does the founding pilot include?',
    a: 'Five founding spots. 90 days free, white-glove setup on your schedule template, zero obligation. Then $150/month for life.',
  },
  {
    q: 'What is the Early Adopter Offer?',
    a: 'The first 25 buyers pay $105/month per facility for 3 months, then $199/month per facility. Unlimited Admin and Floor Supervisor logins, live PPD and state ratios, regular vs. agency hours, the Call-Off Log, and one-click zone sheet and master schedule PDFs.',
  },
  {
    q: 'Do you discount multi-building groups?',
    a: 'Yes. 2 facilities are $225/month total instead of $300, saving $75/month for life. 3+ buildings get scaled lifetime discounts.',
  },
  {
    q: 'Is the live demo using real resident or staff data?',
    a: 'No. Oakridge Meadows is a fictional 96-bed building. The names are invented.',
  },
]

function isLandingTab(value: string): value is LandingTab {
  return TABS.some((tab) => tab.id === value)
}

function tabFromHash(fallback: LandingTab = 'board'): LandingTab {
  const hash = window.location.hash.replace('#', '')
  return isLandingTab(hash) ? hash : fallback
}

export default function LandingPage() {
  const [leadInterest, setLeadInterest] = useState<LeadInterest | null>(null)
  const [tab, setTab] = useState<LandingTab>(() => (typeof window === 'undefined' ? 'board' : tabFromHash()))

  useEffect(() => {
    const syncTab = () => {
      const hash = window.location.hash.replace('#', '')
      if (isLandingTab(hash)) setTab(hash)
      else if (!hash) setTab('board')
    }
    syncTab()
    window.addEventListener('hashchange', syncTab)
    return () => window.removeEventListener('hashchange', syncTab)
  }, [])

  function openLead(interest: LeadInterest) {
    setLeadInterest(interest)
  }

  function selectTab(next: LandingTab) {
    setTab(next)
    if (window.location.hash !== `#${next}`) {
      window.history.replaceState(null, '', `#${next}`)
    }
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
            {TABS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={tab === item.id ? 'is-active' : undefined}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  selectTab(item.id)
                }}
              >
                {item.title}
              </a>
            ))}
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
            <h1>5:45 AM. Someone called off. The floor still has to hold.</h1>
            <p className="hero-copy">
              You already know this morning: crossed-out names, unpaired half-shifts, and PPD math in your head while
              the phone is still ringing. Big Shift Energy is the live House RN board, state-ratio check, and Zones
              sheet — before survey walks in.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/demo">
                Try Interactive Demo
              </Link>
              <button className="btn btn-ghost" type="button" onClick={() => openLead(DEFAULT_LEAD_INTEREST)}>
                Book a 15-Min Walkthrough
              </button>
            </div>
          </div>
        </section>

        <section className="tile-nav-section" aria-label="Jump to a section">
          <div className="wrap">
            <div className="nav-tiles" role="tablist" aria-label="Landing sections">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  className={`nav-tile${tab === item.id ? ' is-active' : ''}`}
                  type="button"
                  role="tab"
                  id={`tab-${item.id}`}
                  aria-selected={tab === item.id}
                  aria-controls={item.id}
                  onClick={() => selectTab(item.id)}
                >
                  <span className="nav-tile-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <strong>
                    <span className="nav-tile-title">{item.title}</span>
                    <span className="nav-tile-short">{item.short}</span>
                  </strong>
                  <span className="nav-tile-hint">{item.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {tab === 'board' ? (
          <section className="section landing-panel" id="board" role="tabpanel" aria-labelledby="tab-board">
            <div className="wrap">
              <p className="eyebrow">Live Board</p>
              <h2>One look. Three shifts. No guessing.</h2>
              <p className="section-lead">
                Sample day at Oakridge Meadows. House RN, both floors, paired halves, live PA ratio badges, and the 3.20
                PPD check. A NEED shows only when a building minimum is actually missed.
              </p>
              <ProductPreview />
            </div>
          </section>
        ) : null}

        {tab === 'features' ? (
          <section className="section landing-panel" id="features" role="tabpanel" aria-labelledby="tab-features">
            <div className="wrap">
              <p className="eyebrow">What it does</p>
              <h2>The jobs the floor actually runs.</h2>
              <p className="section-lead">
                Cover a hole. Check PA ratios. Scan the month for open shifts. Pin an Urgent Need or sync AllShifts and
                Eshyft before lunch.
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
        ) : null}

        {tab === 'calculator' ? (
          <section className="section landing-panel calculator-section" id="calculator" role="tabpanel" aria-labelledby="tab-calculator">
            <div className="wrap">
              <AgencyCalculator />
            </div>
          </section>
        ) : null}

        {tab === 'pricing' ? (
          <section className="section landing-panel" id="pricing" role="tabpanel" aria-labelledby="tab-pricing">
            <div className="wrap">
              <p className="eyebrow">Pricing</p>
              <h2>Simple enough to explain in a hallway.</h2>
              <p className="section-lead">Founding Pilot, Early Adopter ramp, or a lifetime multi-building discount.</p>
              <div className="price-grid">
                <article className="price-card featured">
                  <p className="spotlight-badge">Only 5 Founding Spots — Free for 90 Days</p>
                  <h3>Founding Pilot</h3>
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
                    <li>Call-off log and one-click daily zone sheet &amp; master schedule PDFs</li>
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
        ) : null}

        {tab === 'faq' ? (
          <section className="section landing-panel" id="faq" role="tabpanel" aria-labelledby="tab-faq">
            <div className="wrap">
              <p className="eyebrow">FAQ</p>
              <h2>Straight answers. Then we can talk.</h2>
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
        ) : null}

        <section className="section contact-compact" id="contact">
          <div className="wrap">
            <p className="eyebrow">Walkthrough</p>
            <h2>Tell us about the building. We will keep it practical.</h2>
            <div className="contact-grid">
              <p className="section-lead">
                Founding Pilot: 90 days free, then $150/month for life. Share your role, facility, and work email. We
                will reach out within one business day.
              </p>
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
