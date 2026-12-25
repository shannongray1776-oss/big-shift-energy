import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AgencyCalculator from '../components/AgencyCalculator'
import BrandMark from '../components/BrandMark'
import LeadCaptureForm from '../components/LeadCaptureForm'
import LegalFooter from '../components/LegalFooter'
import ProductPreview from '../components/ProductPreview'
import WalkthroughModal from '../components/WalkthroughModal'
import { checkoutHrefForPlan, stripeUrlForPlan, type CheckoutPlan } from '../lib/checkout'
import {
  DEFAULT_LEAD_INTEREST,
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
    title: 'Live PA §211.12 badges and 3.20 PPD',
    body: 'Each shift header shows a live 28 Pa. Code § 211.12 ratio badge. The 3.20 PPD strip sits with census and live PPD, and both recalculate as soon as the board changes.',
  },
  {
    title: 'Full-month Open Shifts overview',
    body: 'The Monthly Calendar shows the full-month open-shift total by RN, LPN, and CNA, plus a compact breakdown on every day cell.',
  },
  {
    title: 'Rapid-fire Shift Request approvals',
    body: 'Pending pickup, swap, and extra-shift requests sit in a one-tap Approve / Decline queue. Approving places that nurse on the live grid and updates ratios, minimums, and PPD.',
  },
  {
    title: 'Urgent Need and multi-agency workflow',
    body: 'Pin an Urgent Need for internal pickup, then post leftover holes to AllShifts and Eshyft. Hourly sync cancels the duplicate once the shift is covered.',
  },
  {
    title: 'Call-offs stay on the sheet',
    body: 'Call Off, NCNS, and Cancel keep the name visible. A NEED opens only when minimums drop. Restore puts the nurse back on the floor.',
  },
  {
    title: 'Half-shifts count as 0.5',
    body: 'Paired halves fill a full window and count as 0.5 FTE toward PA ratios. The board does that math so you are not adding 4-hour scraps at 6:10 AM.',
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
    q: 'What is the Launch Plan?',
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
            <Link className="btn btn-primary btn-small" to="/onboarding">
              Start setup
            </Link>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="wrap">
            <p className="eyebrow">Built by an ADON for the floor</p>
            <h1>Built by an ADON with a brain too smart for her own good — and zero patience left for 2 AM scheduling chaos.</h1>
            <p className="hero-copy">
              No tech bros. No clipboard consultants. Just a nursing leader who had to think outside the box to survive a
              93-bed facility, got sick of drowning in scheduling errors and endless group texts, and built the exact
              command center she wished existed.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/demo">
                Try Interactive Demo
              </Link>
              <Link className="btn btn-navy" to="/onboarding">
                Start setup
              </Link>
              <button className="btn btn-ghost" type="button" onClick={() => openLead(DEFAULT_LEAD_INTEREST)}>
                Book a 15-Min Walkthrough
              </button>
            </div>
          </div>
        </section>

        <section className="landing-reel-section" aria-label="Landing reel">
          <div className="wrap">
            <figure className="landing-reel-card">
              <video
                controls
                playsInline
                preload="metadata"
                src="/bse-landing-reel.mp4"
                data-testid="landing-reel"
              />
              <figcaption>28 seconds. Real facility receipts. Zero sales pitch.</figcaption>
            </figure>
          </div>
        </section>

        <section className="landing-story" aria-label="The real story">
          <div className="wrap">
            <p className="eyebrow">The real story</p>
            <h2>No sugarcoating.</h2>
            <div className="story-grid">
              <article>
                <p>
                  Let&apos;s be honest about what I actually carry: running clinical, infection control, wounds, staff
                  development, unit management, clearing deficiencies mid-transition with no DON — and still throwing on
                  scrubs to work the floor myself on evenings and weekends every time the building is short.
                </p>
              </article>
              <article>
                <p>
                  Where did I finally snap? Time management and scheduling errors. Trying to hold 1st, 2nd, and 3rd shift
                  together with paper sheets, clunky spreadsheets, and a phone that never shuts up. One missed half-shift,
                  one overlooked 17-hour Night LPN gap, one unlogged call-off, or a ratio drop you don&apos;t catch until
                  state is practically pulling into the lot — and your entire week is on fire. It wasn&apos;t a &quot;work
                  harder&quot; problem. The tools were garbage.
                </p>
              </article>
              <article>
                <p>
                  So I thought outside the box to survive. Instead of paying $800 a month for bloated corporate software
                  designed by people who have never begged for a Sunday 2–10 pickup, I built Big Shift Energy for my own
                  building first — and battle-tested it on real shifts.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="proof-band" aria-label="The receipts">
          <div className="wrap">
            <p className="eyebrow">The receipts</p>
            <div className="proof-strip proof-strip-4">
              <div>
                <strong>Live state ratios &amp; 3.20 PPD math</strong>
                <span>Catch drops before state walks through the door.</span>
              </div>
              <div>
                <strong>Rapid-fire shift approvals</strong>
                <span>Clear pending requests in seconds and watch them land straight on the live schedule.</span>
              </div>
              <div>
                <strong>One-tap chaos control</strong>
                <span>Call Off, NCNS, Switch Role, separate In-House vs. Agency sign-up, and printable HR PTO forms.</span>
              </div>
              <div>
                <strong>Zero 45-minute sales calls</strong>
                <span>I hate talking on the phone too, so test the live demo yourself or spin up your building in 5 minutes.</span>
              </div>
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
              <p className="section-lead">Founding Pilot, Launch Plan ramp, or a lifetime multi-building discount.</p>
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
                  <PlanCheckoutButton plan="founding" className="btn btn-primary">
                    Claim a founding spot
                  </PlanCheckoutButton>
                </article>
                <article className="price-card">
                  <h3>Launch Plan</h3>
                  <p className="price-kicker">First 25 buyers</p>
                  <p className="price">$105/mo</p>
                  <p>First 3 months per facility, then $199/month per facility.</p>
                  <ul>
                    <li>Unlimited Admin and Floor Supervisor logins</li>
                    <li>Live PPD and state ratios</li>
                    <li>Regular vs. agency hours breakdown</li>
                    <li>Call-off log and one-click daily zone sheet &amp; master schedule PDFs</li>
                  </ul>
                  <PlanCheckoutButton plan="launch" className="btn btn-navy">
                    Start Launch Plan
                  </PlanCheckoutButton>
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
            <h2>Skip the 45-minute sales call.</h2>
            <div className="contact-grid">
              <p className="section-lead">
                Test the live demo, or leave your role, facility, and work email if you want a short setup note. Founding
                Pilot: 90 days free, then $150/month for life.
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
          <div className="footer-copy">
            <p>Sample demo data only. Oakridge Meadows is a fictional facility.</p>
            <LegalFooter />
          </div>
        </div>
      </footer>

      <div className="mobile-cta">
        <Link className="btn btn-primary" to="/demo">
          Try demo
        </Link>
        <Link className="btn btn-ghost" to="/onboarding">
          Start setup
        </Link>
      </div>

      {leadInterest ? <WalkthroughModal interest={leadInterest} onClose={() => setLeadInterest(null)} /> : null}
    </div>
  )
}

function PlanCheckoutButton({
  plan,
  className,
  children,
}: {
  plan: CheckoutPlan
  className: string
  children: string
}) {
  const stripe = stripeUrlForPlan(plan)
  if (stripe) {
    return (
      <a className={className} href={stripe} data-testid={`checkout-${plan}`}>
        {children}
      </a>
    )
  }
  return (
    <Link className={className} to={checkoutHrefForPlan(plan)} data-testid={`checkout-${plan}`}>
      {children}
    </Link>
  )
}
