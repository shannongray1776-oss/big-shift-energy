import { useEffect, useState, type ReactNode } from 'react'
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
  { id: 'story', title: 'My Story', short: 'Story', hint: 'ADON, 93 beds', icon: '✎' },
  { id: 'problems', title: 'The Problems', short: 'Problems', hint: 'What broke the week', icon: '!' },
  { id: 'solutions', title: 'Solutions', short: 'Fixes', hint: 'Dummy-proof floor jobs', icon: '✦' },
  { id: 'benefits', title: 'Benefits', short: 'Wins', hint: 'When you use it right', icon: '✓' },
  { id: 'pricing', title: 'Pricing', short: 'Pricing', hint: 'Hallway-simple numbers', icon: '#' },
] as const

type LandingTab = (typeof TABS)[number]['id']

const PROBLEMS = [
  {
    title: 'Time management that never clocks out',
    body: '1st, 2nd, and Night Shift lived on paper sheets, clunky spreadsheets, and a phone that treated 2 AM like a staff meeting.',
  },
  {
    title: 'Scheduling errors and missed half-shifts',
    body: 'A 4-hour scrap looked covered until someone actually counted. Half-shifts vanished into the margins, and the hole showed up after dinner pass.',
  },
  {
    title: 'Night coverage that looked fine until it was not',
    body: 'One overlooked 17-hour Night LPN gap, one floor sitting at zero, and the night still looked staffed on a tired spreadsheet.',
  },
  {
    title: 'Unlogged call-offs and group-text soup',
    body: 'Call-offs lived in screenshots. 47-message threads buried the one useful sentence. State ratio drops waited until the surveyor was practically in the lot.',
  },
]

const FEATURES = [
  {
    title: 'Dummy-proof Daily Schedule',
    body: 'Bright yellow NEED rows with + Fill, one-tap Actions ▾ for Call Off, NCNS, Cancel, Move, Switch Role, and Edit, plus canceled-row strikethrough. Zero spreadsheet formulas. If you can tap a button on your phone, you can run a 93-bed schedule.',
  },
  {
    title: 'Live compliance and 3.20 PPD guardrails',
    body: 'Automatic state ratio math, including per-floor Night LPN and 17-hour Night LPN checks, plus 24-hour 3.20 PPD. The Health Bar flags the miss before the shift starts, not after the clipboard comes out.',
  },
  {
    title: 'Rapid-fire approvals and automated alerts',
    body: 'Clear pending shift requests in seconds and watch them land on the live schedule. Automated email and push alerts go out for Announcements and urgent NEED shifts.',
  },
  {
    title: 'Clean in-house, agency, and admin invite lanes',
    body: 'Separate /join, /join/agency, and /join/admin links. Agency sees open shifts without ever seeing internal PTO. Approved time off still prints a one-tap HR PTO form.',
  },
  {
    title: 'Organized Team Chat and real visibility',
    body: 'Channels stay categorized by Facility, Position Group, and Direct Message. Hours Breakdown is color-coded by RN, LPN, and CNA. Generate PDF stays one tap away.',
  },
]

const BENEFITS = [
  {
    title: 'Fewer scheduling errors',
    body: 'NEED rows, half-shift math, and live ratios do the counting so a missed hole does not wait until the floor is already short.',
  },
  {
    title: 'Hours back every week',
    body: 'Approvals, call-offs, and the daily sheet stop living in three apps and a notes app named “DO NOT DELETE.”',
  },
  {
    title: 'Faster fills without a 2 AM babysitting shift',
    body: 'Urgent NEED alerts and open-shift pickup move coverage without you refreshing a group text from the parking lot.',
  },
  {
    title: 'Cleaner survey readiness',
    body: 'PPD, ratios, zone sheets, and the Call-Off Log stay current, so survey week is a print job instead of a scavenger hunt.',
  },
  {
    title: 'Zero 45-minute sales calls',
    body: 'Test the live demo yourself. I hate talking on the phone too.',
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

function tabFromHash(fallback: LandingTab = 'story'): LandingTab {
  const hash = window.location.hash.replace('#', '')
  return isLandingTab(hash) ? hash : fallback
}

function ExpandBlock({
  summary,
  openLabel,
  closeLabel = 'Show less',
  testId,
  children,
}: {
  summary: string
  openLabel: string
  closeLabel?: string
  testId: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="landing-expand">
      <p className="section-lead">{summary}</p>
      <button
        type="button"
        className="see-more"
        data-testid={testId}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? closeLabel : openLabel}
      </button>
      {open ? <div className="landing-expand-body">{children}</div> : null}
    </div>
  )
}

export default function LandingPage() {
  const [leadInterest, setLeadInterest] = useState<LeadInterest | null>(null)
  const [tab, setTab] = useState<LandingTab>(() => (typeof window === 'undefined' ? 'story' : tabFromHash()))

  useEffect(() => {
    const syncTab = () => {
      const hash = window.location.hash.replace('#', '')
      if (isLandingTab(hash)) setTab(hash)
      else if (!hash) setTab('story')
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
                src="/bse-landing-reel.mp4?v=2"
                data-testid="landing-reel"
              />
              <figcaption>29 seconds. Real facility receipts. Zero sales pitch.</figcaption>
            </figure>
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

        {tab === 'story' ? (
          <section className="section landing-panel" id="story" role="tabpanel" aria-labelledby="tab-story" data-testid="landing-story">
            <div className="wrap">
              <p className="eyebrow">My story</p>
              <h2>ADON, 93 beds, and a building that would not staff itself.</h2>
              <ExpandBlock
                summary="Clinical, infection control, wounds, staff development, unit management, and short evening shifts — I had to think outside the box to survive."
                openLabel="Read full story"
                testId="expand-story"
              >
                <div className="story-grid story-grid-1">
                  <article>
                    <h3>What I actually carried</h3>
                    <p>
                      Clearing deficiencies mid-transition with no DON, then throwing on scrubs for short evening and
                      weekend shifts. No clipboard consultants. No spare DON in the wings. I built Big Shift Energy for my
                      own building first, then battle-tested it on real shifts.
                    </p>
                  </article>
                </div>
              </ExpandBlock>
            </div>
          </section>
        ) : null}

        {tab === 'problems' ? (
          <section className="section landing-panel" id="problems" role="tabpanel" aria-labelledby="tab-problems" data-testid="landing-problems">
            <div className="wrap">
              <p className="eyebrow">The problems</p>
              <h2>The problems I was drowning in.</h2>
              <ExpandBlock
                summary="Time management, scheduling errors, missed half-shifts, and a phone that never learned office hours."
                openLabel="See details"
                testId="expand-problems"
              >
                <div className="problem-grid">
                  {PROBLEMS.map((item) => (
                    <article className="problem-card" key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </article>
                  ))}
                </div>
              </ExpandBlock>
            </div>
          </section>
        ) : null}

        {tab === 'solutions' ? (
          <section className="section landing-panel" id="solutions" role="tabpanel" aria-labelledby="tab-solutions" data-testid="landing-solutions">
            <div className="wrap">
              <p className="eyebrow">Dummy-proof solutions</p>
              <h2>Built so the floor can actually run it.</h2>
              <ExpandBlock
                summary="Daily Schedule, live ratios, approvals and alerts, invite lanes, and Team Chat — dummy-proof when used as built."
                openLabel="Expand"
                testId="expand-solutions"
              >
                <div className="feature-grid solution-grid">
                  {FEATURES.map((feature, index) => (
                    <article className="feature-card" key={feature.title}>
                      <p className="feature-index">0{index + 1}</p>
                      <h3>{feature.title}</h3>
                      <p>{feature.body}</p>
                    </article>
                  ))}
                </div>
                <div className="landing-board-preview">
                  <p className="eyebrow">Live Board</p>
                  <h3>One look. Three shifts. No guessing.</h3>
                  <ProductPreview />
                </div>
              </ExpandBlock>
            </div>
          </section>
        ) : null}

        {tab === 'benefits' ? (
          <section className="section landing-panel" id="benefits" role="tabpanel" aria-labelledby="tab-benefits" data-testid="landing-benefits">
            <div className="wrap">
              <p className="eyebrow">The full benefits</p>
              <h2>When you actually use it right.</h2>
              <ExpandBlock
                summary="Fewer scheduling errors, hours back every week, faster fills, and cleaner survey readiness."
                openLabel="See details"
                testId="expand-benefits"
              >
                <div className="benefit-grid">
                  {BENEFITS.map((item) => (
                    <article className="benefit-card" key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </article>
                  ))}
                </div>
                <div className="landing-board-preview">
                  <AgencyCalculator />
                </div>
              </ExpandBlock>
            </div>
          </section>
        ) : null}

        {tab === 'pricing' ? (
          <section className="section landing-panel" id="pricing" role="tabpanel" aria-labelledby="tab-pricing">
            <div className="wrap">
              <p className="eyebrow">Pricing</p>
              <h2>Simple enough to explain in a hallway.</h2>
              <ExpandBlock
                summary="Founding Pilot, Launch Plan ramp, or a lifetime multi-building discount."
                openLabel="See details"
                testId="expand-pricing"
              >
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
              <div className="faq-list">
                {FAQS.map((item) => (
                  <article className="faq-item" key={item.q}>
                    <h3>{item.q}</h3>
                    <p>{item.a}</p>
                  </article>
                ))}
              </div>
              </ExpandBlock>
            </div>
          </section>
        ) : null}

        <section className="section contact-compact" id="contact">
          <div className="wrap">
            <p className="eyebrow">Walkthrough</p>
            <h2>Skip the 45-minute sales call.</h2>
            <ExpandBlock
              summary="Test the live demo, or leave a short setup note. I hate talking on the phone too."
              openLabel="Expand"
              testId="expand-contact"
            >
              <div className="contact-grid">
                <p className="section-lead">
                  Leave your role, facility, and work email if you want a short setup note. Founding Pilot: 90 days free,
                  then $150/month for life.
                </p>
                <LeadCaptureForm idPrefix="contact" variant="page" defaultInterest={DEFAULT_LEAD_INTEREST} />
              </div>
            </ExpandBlock>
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
