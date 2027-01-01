import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import BrandWordmark from '../components/BrandWordmark'
import LeadCaptureForm from '../components/LeadCaptureForm'
import { DashboardPreview, MonthlyPreview, SchedulePreview } from '../components/MarketingPreviews'
import PublicFooter from '../components/PublicFooter'
import PublicHeader from '../components/PublicHeader'
import WalkthroughModal from '../components/WalkthroughModal'
import { checkoutHrefForPlan, stripeUrlForPlan, type CheckoutPlan } from '../lib/checkout'
import {
  AI_ASSISTANT_LEAD_INTEREST,
  ANNUAL_LEAD_INTEREST,
  DEFAULT_LEAD_INTEREST,
  FOUNDING_LEAD_INTEREST,
  MULTI_FACILITY_LEAD_INTEREST,
  type LeadInterest,
} from '../lib/leads'

const PROBLEMS = [
  { title: 'Last-Minute Call-Offs', body: 'Identify coverage gaps and coordinate staffing changes directly from the schedule.' },
  { title: 'Unfilled Shifts', body: 'See exactly where coverage is needed by date, floor, shift, and position.' },
  {
    title: 'Manual Staffing Calculations',
    body: 'Monitor PPD, census-dependent staffing requirements, and role-specific coverage indicators.',
  },
  { title: 'Agency Utilization', body: 'Distinguish in-house staffing from agency coverage and review staffing hours.' },
  { title: 'Communication Breakdowns', body: 'Keep announcements, staffing updates, and employee requests organized.' },
  {
    title: 'Administrative Reporting',
    body: 'Access staffing sheets, attendance information, schedule exports, and operational reports.',
  },
]

const FEATURES = [
  {
    id: 'dashboard',
    label: 'Live Dashboard',
    heading: 'Live Dashboard',
    body: 'See census, PPD, staffing ratios, urgent coverage needs, agency hours, notifications, announcements, and staffing trends in one live picture.',
    highlights: [
      'Census and live PPD',
      'Staffing ratio indicators',
      'Urgent coverage needs',
      'Agency hours and notifications',
      'Facility announcements and staffing trends',
    ],
    preview: 'dashboard' as const,
  },
  {
    id: 'daily',
    label: 'Daily Scheduling',
    heading: 'Daily Scheduling',
    body: 'Manage the day by shift, floor, and position, including partial-shift coverage and Needs Only filtering.',
    highlights: [
      'Shift and floor management',
      'Partial-shift coverage',
      'Employee assignments',
      'Call-off processing and staffing adjustments',
      'Needs Only filtering',
    ],
    preview: 'schedule' as const,
  },
  {
    id: 'monthly',
    label: 'Monthly Scheduling',
    heading: 'Monthly Scheduling',
    body: 'Review the month as a coverage calendar, including open shifts, projected staffing, master schedule uploads, and zones or master monthly schedule printouts.',
    highlights: [
      'Interactive monthly coverage calendar',
      'Open shifts by date and position',
      'Projected staffing indicators',
      'Master schedule uploads and recurring rotations',
      'Monthly exports and zones or master monthly schedule printouts',
    ],
    preview: 'monthly' as const,
  },
  {
    id: 'intelligence',
    label: 'Staffing Intelligence',
    heading: 'Staffing Intelligence',
    body: 'Census-dependent calculations and configurable staffing minimums surface PPD, RN, LPN, and CNA indicators, shift-specific coverage, and fractional staffing-hour shortages.',
    highlights: [
      'Census-dependent calculations',
      'Configurable staffing minimums',
      'PPD monitoring',
      'RN, LPN, and CNA indicators',
      'Shift-specific coverage and fractional hour shortages',
    ],
    preview: 'dashboard' as const,
    note: 'Big Shift Energy supports staffing oversight. Facilities remain responsible for independently verifying their applicable regulatory requirements.',
  },
  {
    id: 'agency',
    label: 'Agency Management',
    heading: 'Agency Management',
    body: 'Keep agency coverage distinct from in-house staffing, including utilization, hours, designated opportunities, and agency-specific access.',
    highlights: [
      'Agency and in-house staffing separation',
      'Agency utilization and agency hours',
      'Designated staffing opportunities',
      'Agency-specific access',
    ],
    preview: 'schedule' as const,
  },
  {
    id: 'attendance',
    label: 'Attendance and Call-Offs',
    heading: 'Attendance and Call-Offs',
    body: 'Log call-offs and NCNS events, review attendance history, and export filterable reports for administrative follow-up.',
    highlights: [
      'Call-off logging',
      'NCNS documentation',
      'Employee attendance history',
      'Repeat incident identification',
      'Filterable and exportable reports',
    ],
    preview: 'schedule' as const,
  },
  {
    id: 'requests',
    label: 'Employee Requests',
    heading: 'Employee Requests',
    body: 'Employees can review personal schedules, request available shifts, and submit PTO for administrative review.',
    highlights: [
      'Personal scheduling access',
      'Available shifts',
      'Shift pickup requests',
      'PTO requests',
      'Administrative review and approval',
    ],
    preview: 'schedule' as const,
  },
  {
    id: 'communication',
    label: 'Team Communication',
    heading: 'Team Communication',
    body: 'Keep facility announcements, Team Chat, staffing updates, and supported notifications in one organized place.',
    highlights: [
      'Facility announcements',
      'Team Chat',
      'Staffing updates',
      'Supported notifications',
      'Organized communication',
    ],
    preview: 'dashboard' as const,
  },
  {
    id: 'admin',
    label: 'Administration and Reporting',
    heading: 'Administration and Reporting',
    body: 'Manage the staff roster, accounts, authorized role-based workspaces, change review, and staffing reports with PDF and Excel exports.',
    highlights: [
      'Staff roster and account management',
      'Authorized role-based workspaces',
      'Change review',
      'Staffing reports',
      'PDF and Excel exports, including zones or master monthly schedule printouts',
    ],
    preview: 'monthly' as const,
  },
]

const AUDIENCES = [
  {
    title: 'Nursing Leadership',
    body: 'Directors of Nursing, Assistant Directors of Nursing, and clinical leaders can monitor staffing, review coverage, and identify concerns that need attention.',
  },
  {
    title: 'Administrators and Regional Leadership',
    body: 'Review agency utilization, staffing trends, and building-level workforce information through authorized facility workspaces.',
  },
  {
    title: 'RN Supervisors and Unit Managers',
    body: 'Coordinate coverage, manage staffing changes, and access current staffing information directly from the floor.',
  },
  {
    title: 'Staffing Coordinators',
    body: 'Build schedules, manage requests, review available coverage, and maintain organized staffing records.',
  },
  {
    title: 'Nursing Employees',
    body: 'Access personal schedules, request available shifts, submit eligible requests, and receive staffing updates.',
  },
  {
    title: 'Agency Personnel',
    body: 'Access designated staffing opportunities through appropriately restricted accounts.',
  },
]

const FAQS = [
  {
    id: 'nursing-homes',
    q: 'Is Big Shift Energy specifically designed for nursing homes?',
    a: 'Yes. It is a staffing command center for skilled nursing and long-term care: daily schedules, PPD, ratios, agency hours, call-off logs, and zones or master monthly schedule printouts.',
  },
  {
    id: 'master-schedule',
    q: 'Can we use our existing master schedule?',
    a: 'Yes. Facilities can upload a master schedule or start from a ready-made template, then roll the monthly schedule forward.',
  },
  {
    id: 'payroll',
    q: 'Does Big Shift Energy replace our payroll system?',
    a: 'No. Big Shift Energy is designed to complement existing facility systems. It does not require an organization to replace payroll or clinical software.',
  },
  {
    id: 'phones',
    q: 'Can supervisors access the application from their phones?',
    a: 'Yes. Supervisors can review staffing, move coverage, and log call-offs from a phone. The web app is mobile-friendly and can be installed to a home screen.',
  },
  {
    id: 'employee-requests',
    q: 'Can employees request available shifts?',
    a: 'Yes. Employees can request pickups and additional shifts. Leadership reviews those requests before the live board changes.',
  },
  {
    id: 'agency-access',
    q: 'Can agency employees access designated staffing opportunities?',
    a: 'Yes. Agency accounts use a separate join path and see designated staffing opportunities without in-house PTO details.',
  },
  {
    id: 'requirements',
    q: 'Can we configure our own staffing requirements?',
    a: 'Yes. Census-dependent calculations and configurable staffing minimums can reflect the building’s own RN, LPN, CNA, floor, and night-hour expectations.',
  },
  {
    id: 'calculations',
    q: 'How does Big Shift Energy calculate staffing indicators?',
    a: 'The workspace uses census, scheduled hours, configured minimums, and role-specific coverage checks to show PPD and staffing indicators. Facilities remain responsible for independently verifying applicable regulatory requirements.',
  },
  {
    id: 'multiple-facilities',
    q: 'Can we operate multiple facilities?',
    a: 'Yes. Each building keeps its own dedicated workspace. Standard additional buildings are $100 per month. Larger groups can request personalized multi-facility pricing. A centralized regional dashboard is not part of the current product.',
  },
  {
    id: 'cost',
    q: 'How much does Big Shift Energy cost?',
    a: 'The first building is $199 per month flat, not per user, with a 14-day free trial and a card required. Annual billing is $1,990 per building per year. Each additional building is $100 per month. Groups can request personalized multi-facility pricing. The AI Staffing Assistant is an optional $99 per building per month add-on.',
  },
  {
    id: 'trial',
    q: 'What is included in the free trial?',
    a: 'The 14-day trial uses the Standard facility workspace. A card is required to start. After the trial, monthly billing is $199 for the first building unless a different approved arrangement is in place.',
  },
  {
    id: 'ai-assistant',
    q: 'What is the AI Staffing Assistant?',
    a: 'It is an optional $99 per building per month add-on that helps bring agency staffing portal confirmation activity into the existing staffing workspace. Leadership still reviews coverage before relying on it. It does not guarantee fills or replace administrative decisions.',
  },
  {
    id: 'onboarding',
    q: 'How does facility onboarding work?',
    a: 'A facility can start setup online: plan, ratios and floor minimums, master schedule, then in-house and agency join codes. Founding buildings also get dedicated onboarding assistance.',
  },
  {
    id: 'export',
    q: 'Can we export our staffing information?',
    a: 'Yes. Supported exports include daily staffing sheets, zones or master monthly schedule printouts, monthly Excel exports, call-off reports, hours breakdowns, and agency utilization summaries.',
  },
  {
    id: 'demo-privacy',
    q: 'Is our employee information visible in the public demo?',
    a: 'No. Oakridge Meadows is a fictional 96-bed building. The names, census, and messages are invented and stay isolated from production facility data.',
  },
  {
    id: 'mobile-apps',
    q: 'Is the application available on Android and iPhone?',
    a: 'The Android application has been submitted to the Google Play Store and is pending approval. iPhone users can open the supported web application or add it to the home screen. An Apple App Store application has not been released.',
  },
  {
    id: 'walkthrough',
    q: 'How do we request a personalized walkthrough?',
    a: 'Use Schedule a 15-Minute Walkthrough on this page, or email shannon@bigshiftenergy.app.',
  },
  {
    id: 'founding',
    q: 'Who qualifies for the Founding Facilities program?',
    a: 'Founding Facilities are by invitation only. Invited buildings receive 3 months free, then $150 per building per month for life, subject to the existing approved offer terms.',
  },
  {
    id: 'cancel',
    q: 'How do cancellation and billing work?',
    a: 'Standard monthly billing is $199 for the first building, with a 14-day trial and a card required. Annual billing is $1,990 per building per year when that pathway is arranged. Additional buildings are $100 per month. Questions about cancellation or an existing subscription can be sent to shannon@bigshiftenergy.app.',
  },
]

const BUILDING_EXAMPLES = [
  { buildings: 1, cost: '$199' },
  { buildings: 2, cost: '$299' },
  { buildings: 3, cost: '$399' },
  { buildings: 4, cost: '$499' },
  { buildings: 5, cost: '$599' },
]

export default function LandingPage() {
  const [leadInterest, setLeadInterest] = useState<LeadInterest | null>(null)
  const [featureId, setFeatureId] = useState(FEATURES[0].id)
  const [openFaq, setOpenFaq] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    const hash = window.location.hash.replace('#', '')
    return FAQS.some((item) => item.id === hash) ? hash : null
  })
  const [showWalkthroughForm, setShowWalkthroughForm] = useState(false)
  const selectedFeature = useMemo(
    () => FEATURES.find((item) => item.id === featureId) ?? FEATURES[0],
    [featureId],
  )

  useEffect(() => {
    const hash = window.location.hash.replace('#', '')
    if (!hash) return
    const target = document.getElementById(hash)
    if (target) target.scrollIntoView()
  }, [])

  return (
    <div className="site-shell marketing-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <PublicHeader current="home" />

      <main id="main">
        <section className="hero marketing-hero" id="hero">
          <div className="wrap hero-grid hero-grid-split">
            <div>
              <p className="eyebrow">Staffing command center for skilled nursing</p>
              <h1>
                Take control of your staffing. Before your staffing takes <span className="amber-word">control</span> of
                you.
              </h1>
              <p className="hero-copy">
                Big Shift Energy is a staffing command center built specifically for skilled nursing and long-term care.
                Manage schedules, monitor staffing ratios and PPD, coordinate agency coverage, and keep your entire team
                connected without the spreadsheets, endless group texts, and administrative chaos.
              </p>
              <p className="brand-statement">Built by nursing leadership. Designed for the floor. Actively used in long-term care.</p>
              <div className="hero-actions">
                <Link className="btn btn-primary" to="/demo">
                  Explore the Live Demo
                </Link>
                <PlanCheckoutButton plan="standard" className="btn btn-navy">
                  Start 14-Day Trial
                </PlanCheckoutButton>
              </div>
              <p className="trial-note">14-day free trial. Card required. First building $199/month after the trial.</p>
            </div>
            <figure className="landing-reel-card" data-testid="landing-reel">
              <video
                controls
                playsInline
                muted
                preload="metadata"
                poster="/video-poster.png?v=c4"
                src="/bse-landing-reel.mp4?v=3"
              >
                <track
                  kind="captions"
                  src="/bse-landing-reel.vtt"
                  srcLang="en"
                  label="English captions"
                  default
                />
                Your browser does not support embedded video. Open the live demo to explore the product.
              </video>
              <figcaption>See Big Shift Energy in action. Product walkthrough using the fictional Oakridge Meadows demo.</figcaption>
            </figure>
          </div>
        </section>

        <section className="credibility-strip" aria-label="Product credibility highlights">
          <div className="wrap credibility-grid">
            <p>Built by an Active Nursing Leader</p>
            <p>Designed for Skilled Nursing and LTC</p>
            <p>Actively Used in a Healthcare Facility</p>
            <p>Flat-Rate Facility Pricing</p>
          </div>
        </section>

        <section className="section ivory-section" id="problems" data-testid="landing-problems">
          <div className="wrap">
            <p className="eyebrow">The problem</p>
            <h2>Staffing a nursing home shouldn’t require a second full-time job.</h2>
            <p className="section-lead">
              Long-term care leaders are responsible for resident care, regulatory oversight, employee concerns,
              admissions, and the daily operations of their buildings. Somewhere in the middle of all that, they’re also
              expected to keep every shift staffed.
            </p>
            <p className="section-lead">
              When schedules, call-offs, staffing calculations, and coverage requests are scattered across spreadsheets,
              paper schedules, and group messages, even a routine staffing change can become unnecessarily complicated.
            </p>
            <p className="section-lead">Big Shift Energy brings those responsibilities together in one connected workspace.</p>
            <div className="problem-grid">
              {PROBLEMS.map((item) => (
                <article className="problem-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="product" data-testid="landing-product">
          <div className="wrap">
            <p className="eyebrow">Product</p>
            <h2>One platform. One live staffing picture.</h2>
            <p className="section-lead">
              From the nursing office to the floor, Big Shift Energy gives your team a shared view of staffing needs,
              scheduling changes, and daily operations.
            </p>
          </div>
        </section>

        <section className="section ivory-section feature-showcase" id="features" data-testid="landing-features">
          <div className="wrap">
            <p className="eyebrow">Features</p>
            <h2>Everything your staffing team needs, in one place.</h2>
            <div className="feature-tabs" role="tablist" aria-label="Product features">
              {FEATURES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`tab-${item.id}`}
                  aria-selected={featureId === item.id}
                  aria-controls={`panel-${item.id}`}
                  className={`feature-tab${featureId === item.id ? ' is-active' : ''}`}
                  onClick={() => setFeatureId(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <label className="feature-select-label" htmlFor="feature-select">
              Feature category
              <select
                id="feature-select"
                value={featureId}
                onChange={(event) => setFeatureId(event.target.value)}
              >
                {FEATURES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <article
              className="feature-panel"
              role="tabpanel"
              id={`panel-${selectedFeature.id}`}
              aria-labelledby={`tab-${selectedFeature.id}`}
            >
              <div>
                <h3>{selectedFeature.heading}</h3>
                <p>{selectedFeature.body}</p>
                <ul>
                  {selectedFeature.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                {'note' in selectedFeature && selectedFeature.note ? <p className="feature-note">{selectedFeature.note}</p> : null}
                <Link className="btn btn-navy" to="/demo">
                  Open this in the live demo
                </Link>
              </div>
              <FeaturePreview kind={selectedFeature.preview} />
            </article>
          </div>
        </section>

        <section className="section navy-section" id="ai-assistant">
          <div className="wrap ai-grid">
            <div>
              <p className="eyebrow">AI Staffing Assistant</p>
              <h2>Let your staffing software do more of the follow-up.</h2>
              <p className="section-lead">
                Agency coverage often involves multiple platforms, repeated confirmation checks, and constant follow-up.
                The optional Big Shift Energy AI Staffing Assistant helps bring agency confirmation activity into your
                existing staffing workflow, giving leadership a clearer picture of coverage that still requires attention.
              </p>
              <ul className="plain-list">
                <li>Supported agency staffing portal confirmation monitoring</li>
                <li>Agency staffing confirmation follow-up</li>
                <li>Improved visibility into coverage activity</li>
                <li>Centralized review of relevant agency updates</li>
                <li>Continued administrative oversight</li>
              </ul>
              <p className="section-lead">
                An agency confirms coverage for an upcoming shift. Instead of repeatedly checking multiple supported
                agency staffing portals, leadership can review relevant confirmation activity within the staffing
                workspace and verify the coverage before relying on it.
              </p>
              <p className="ai-price">Optional add-on — $99 per building/month.</p>
              <button className="btn btn-primary" type="button" onClick={() => setLeadInterest(AI_ASSISTANT_LEAD_INTEREST)}>
                Explore the AI Staffing Assistant
              </button>
            </div>
          </div>
        </section>

        <section className="section" id="story" data-testid="landing-story">
          <div className="wrap founder-layout">
            <p className="eyebrow founder-kicker">Our Story</p>
            <h2 className="founder-heading">I didn’t set out to build a software company. I set out to make my own job manageable.</h2>
            <p className="founder-opening">I’m Shannon Gray, an Assistant Director of Nursing working in long-term care.</p>
            <figure className="founder-profile">
              <picture>
                <source
                  type="image/avif"
                  srcSet="/founder/shannon-gray-390.avif 390w, /founder/shannon-gray-640.avif 640w, /founder/shannon-gray-941.avif 941w"
                  sizes="(max-width: 720px) 88vw, 38vw"
                />
                <source
                  type="image/webp"
                  srcSet="/founder/shannon-gray-390.webp 390w, /founder/shannon-gray-640.webp 640w, /founder/shannon-gray-941.webp 941w"
                  sizes="(max-width: 720px) 88vw, 38vw"
                />
                <img
                  src="/founder/shannon-gray-640.jpg"
                  srcSet="/founder/shannon-gray-390.jpg 390w, /founder/shannon-gray-640.jpg 640w, /founder/shannon-gray-941.jpg 941w"
                  sizes="(max-width: 720px) 88vw, 38vw"
                  width={640}
                  height={1137}
                  loading="lazy"
                  decoding="async"
                  alt="Shannon Gray, founder of Big Shift Energy and Assistant Director of Nursing"
                />
              </picture>
              <figcaption>
                <strong>Shannon Gray, ADON</strong>
                <span>Founder, Big Shift Energy</span>
                <span>Assistant Director of Nursing | Infection Prevention Certified</span>
              </figcaption>
            </figure>
            <div className="founder-story">
              <p>
                Like many nursing leaders, my responsibilities rarely fit neatly into a job description. Between clinical
                oversight, infection prevention, wound care, staff development, regulatory compliance, and the everyday
                realities of helping run a 93-bed nursing facility, staffing became one more responsibility that demanded
                an unreasonable amount of time and attention.
              </p>
              <p>
                I was constantly navigating spreadsheets, last-minute call-offs, agency coordination, staffing ratios,
                schedule changes, and endless messages trying to keep everyone on the same page.
              </p>
              <p>What frustrated me most wasn’t the work itself. It was how unnecessarily complicated the tools made it.</p>
              <p>
                I needed something that understood how a nursing home actually operates. Something that could tell me
                where I was short, what my staffing numbers looked like, which shifts needed coverage, and how a single
                staffing change affected the bigger picture.
              </p>
              <p>So, I built it.</p>
              <p>Big Shift Energy started as a practical solution to a problem I was experiencing every single day.</p>
              <p>
                I built it while actively working in nursing leadership, using the challenges I encountered in my own
                building to guide its development. Every improvement has been shaped by the realities of managing staffing
                alongside the countless other responsibilities that come with running a nursing facility.
              </p>
              <p>
                Today, Big Shift Energy is actively being used in a skilled nursing facility, where it continues to evolve
                alongside real-world operational needs.
              </p>
              <p>
                My goal is simple. Give nursing leaders better tools, give employees better communication, and give
                healthcare organizations a clearer understanding of their staffing operations.
              </p>
              <p>
                Because the people responsible for caring for everyone else deserve technology that actually makes their
                lives easier.
              </p>
              <p className="founder-close">Built by nursing leadership. For nursing leadership.</p>
              <p className="founder-signoff">— Shannon Gray</p>
            </div>
          </div>
        </section>

        <section className="section ivory-section" id="implementation" data-testid="landing-benefits">
          <div className="wrap">
            <p className="eyebrow">Real-world implementation</p>
            <h2>Built in the real world. Not just for it.</h2>
            <p className="section-lead">
              Big Shift Energy is actively used in a skilled nursing facility. Its ongoing development is informed by the
              daily operational challenges experienced by nursing leadership, supervisors, staffing coordinators, and
              healthcare employees.
            </p>
            <ul className="plain-list compact-list">
              <li>Active facility implementation</li>
              <li>Continuous improvement informed by real-world use</li>
              <li>Facility-specific branding</li>
              <li>Dedicated facility workspaces</li>
              <li>Administrative and employee-facing workflows</li>
            </ul>
          </div>
        </section>

        <section className="section" id="demo" data-testid="landing-demo">
          <div className="wrap demo-cta">
            <p className="eyebrow">Live interactive demo</p>
            <h2>Don’t take our word for it. Take the controls.</h2>
            <p className="section-lead">
              Explore a fully interactive sample facility and experience how Big Shift Energy handles the everyday
              realities of long-term care staffing.
            </p>
            <p className="section-lead">No sales call. No registration required.</p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/demo">
                Launch Interactive Demo
              </Link>
            </div>
          </div>
        </section>

        <section className="section ivory-section" id="audiences">
          <div className="wrap">
            <p className="eyebrow">Who it’s built for</p>
            <h2>Different responsibilities. One connected staffing platform.</h2>
            <div className="audience-grid audience-grid-compact">
              {AUDIENCES.map((item) => (
                <article className="audience-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="pricing">
          <div className="wrap">
            <p className="eyebrow">Pricing</p>
            <h2>Straightforward pricing. Built around your building.</h2>
            <p className="section-lead">
              Predictable facility-based pricing with the tools your staffing team needs. No per-user pricing for your
              standard facility workspace.
            </p>
            <div className="price-grid price-grid-primary">
              <article className="price-card featured">
                <h3>Standard</h3>
                <p className="price">$199/month</p>
                <p>Per building.</p>
                <ul>
                  <li>Unlimited administrator and floor supervisor logins</li>
                  <li>Staffing dashboard</li>
                  <li>Daily and monthly scheduling</li>
                  <li>PPD and configured staffing ratios</li>
                  <li>Agency and in-house staffing oversight</li>
                  <li>Call-off logs</li>
                  <li>Employee requests</li>
                  <li>Team communication</li>
                  <li>Existing reports and exports, including zones or master monthly schedule printouts</li>
                </ul>
                <p>14-day free trial. Card required.</p>
                <PlanCheckoutButton plan="standard" className="btn btn-primary">
                  Start 14-Day Trial
                </PlanCheckoutButton>
              </article>
              <article className="price-card featured">
                <h3>Annual</h3>
                <p className="price">$1,990/year</p>
                <p>Per building.</p>
                <ul>
                  <li>Save $398 annually</li>
                  <li>Equivalent to two months free compared with monthly billing</li>
                  <li>Include all applicable Standard features</li>
                  <li>14-day free trial. Card required.</li>
                </ul>
                <p className="muted">Annual checkout is arranged by inquiry so the correct billing interval is confirmed before any charge.</p>
                <button className="btn btn-navy" type="button" onClick={() => setLeadInterest(ANNUAL_LEAD_INTEREST)}>
                  Ask About Annual Billing
                </button>
              </article>
            </div>

            <div className="price-secondary">
              <article className="price-card">
                <h3>Additional Buildings</h3>
                <p className="price">$100/month</p>
                <p>For each additional building under the applicable standard monthly pricing structure. Each facility receives its own dedicated workspace.</p>
                <table className="price-table">
                  <thead>
                    <tr>
                      <th>Buildings</th>
                      <th>Monthly cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BUILDING_EXAMPLES.map((row) => (
                      <tr key={row.buildings}>
                        <td>{row.buildings}</td>
                        <td>{row.cost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="muted">These examples apply to standard monthly pricing. They do not apply to separately negotiated agreements.</p>
              </article>
              <article className="price-card">
                <h3>AI Staffing Assistant</h3>
                <p className="price">+$99/month per building</p>
                <p>Optional add-on. Helps bring agency staffing portal confirmation activity into the staffing workspace. Leadership still verifies coverage before relying on it.</p>
                <a className="btn btn-ghost" href="#ai-assistant">
                  See the AI Staffing Assistant
                </a>
              </article>
            </div>

            <div className="price-specials">
              <article className="price-card">
                <p className="spotlight-badge">By invitation only</p>
                <h3>Founding Facilities</h3>
                <p className="price">3 months free</p>
                <ul>
                  <li>Three months free</li>
                  <li>$150 per building per month for life following the promotional period, subject to the existing approved offer terms</li>
                  <li>Dedicated onboarding assistance</li>
                  <li>Invitation required</li>
                </ul>
                <button className="btn btn-navy" type="button" onClick={() => setLeadInterest(FOUNDING_LEAD_INTEREST)}>
                  Request Founding Facility Consideration
                </button>
              </article>
              <article className="price-card">
                <h3>Multi-Facility Organizations</h3>
                <p>
                  Personalized pricing is available for groups whose needs go beyond standard additional-building pricing.
                  Standard extra buildings remain $100/month. Custom organizational agreements are quoted separately.
                </p>
                <button className="btn btn-primary" type="button" onClick={() => setLeadInterest(MULTI_FACILITY_LEAD_INTEREST)}>
                  Discuss Your Organization
                </button>
              </article>
            </div>
          </div>
        </section>

        <section className="section ivory-section" id="mobile">
          <div className="wrap mobile-grid">
            <div>
              <p className="eyebrow">Mobile accessibility</p>
              <h2>Staffing doesn’t stop when you leave the office.</h2>
              <p className="section-lead">
                Whether you’re managing a call-off from home, reviewing coverage during morning meeting, or checking
                staffing directly from the floor, Big Shift Energy keeps your team connected.
              </p>
              <ul className="plain-list">
                <li>Mobile-friendly scheduling</li>
                <li>Personal schedule access</li>
                <li>Open-shift requests</li>
                <li>Supported notifications</li>
                <li>Team Chat</li>
                <li>Facility announcements</li>
                <li>Home-screen installation where supported</li>
              </ul>
              <p className="section-lead">
                Android application submitted to the Google Play Store. Availability coming soon, pending approval.
              </p>
              <p className="section-lead">
                iPhone access is through the supported web application or the home-screen installation process. An Apple
                App Store application has not been released.
              </p>
              <details className="install-guide">
                <summary>Home-screen installation instructions</summary>
                <p>On iPhone, open Big Shift Energy in Safari, tap Share, then tap Add to Home Screen.</p>
                <p>On Android, open the site in Chrome, tap the menu, then tap Install app or Add to Home screen.</p>
              </details>
            </div>
            <div className="phone-frame" aria-label="Approved product preview in a mobile frame">
              <DashboardPreview />
            </div>
          </div>
        </section>

        <section className="section" id="trust">
          <div className="wrap">
            <p className="eyebrow">Security and privacy</p>
            <h2>Your facility. Your information. Your control.</h2>
            <p className="section-lead">
              Healthcare organizations need clear control over who can access their staffing information. Big Shift Energy
              provides dedicated facility workspaces, role-based access, administrative oversight, and practical tools for
              managing workforce information.
            </p>
            <div className="feature-grid">
              <article className="feature-card">
                <h3>Role-based access</h3>
                <p>Admin, supervisor, in-house, and agency accounts see the workflows that belong to their role.</p>
              </article>
              <article className="feature-card">
                <h3>Dedicated facility workspaces</h3>
                <p>Each building keeps a dedicated workspace and its own join paths.</p>
              </article>
              <article className="feature-card">
                <h3>Administrative account management</h3>
                <p>Administrators manage staff rosters, user accounts, and invite links from Accounts.</p>
              </article>
              <article className="feature-card">
                <h3>Employee information protection</h3>
                <p>Public pages and the demo use fictional sample data. Production staff details stay inside the facility workspace.</p>
              </article>
              <article className="feature-card">
                <h3>Administrative change review</h3>
                <p>Leadership can review requests, inspect changes, and use available undo controls.</p>
              </article>
              <article className="feature-card">
                <h3>Data export capabilities</h3>
                <p>Facilities can export staffing sheets, zones or master monthly schedule printouts, call-off reports, and hours summaries.</p>
              </article>
              <article className="feature-card">
                <h3>Facility-specific access permissions</h3>
                <p>Join codes and role assignments keep access tied to the building and the person’s job.</p>
              </article>
            </div>
            <p className="section-lead">
              The interactive demo uses fictional Oakridge Meadows data. Approved product footage on this site is a
              walkthrough of that sample workspace, not a live facility record.
            </p>
            <p className="section-lead">
              Privacy Policy, Terms of Service, customer support, and security or implementation questions:{' '}
              <Link to="/privacy">Privacy Policy</Link>, <Link to="/terms">Terms of Service</Link>, and{' '}
              <a href="mailto:shannon@bigshiftenergy.app">shannon@bigshiftenergy.app</a>.
            </p>
            <p className="section-lead">
              Big Shift Energy supports staffing oversight and operational decision-making. It does not replace a
              facility’s responsibility to independently verify its staffing requirements and regulatory compliance.
            </p>
          </div>
        </section>

        <section className="section ivory-section" id="faq">
          <div className="wrap">
            <p className="eyebrow">FAQ</p>
            <h2>Direct answers for nursing leadership.</h2>
            <div className="faq-list">
              {FAQS.map((item) => (
                <details
                  className="faq-item"
                  key={item.id}
                  id={item.id}
                  open={openFaq === item.id}
                  onToggle={(event) => {
                    const nextOpen = event.currentTarget.open
                    setOpenFaq((current) => (nextOpen ? item.id : current === item.id ? null : current))
                  }}
                >
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="section navy-section final-cta" id="contact">
          <div className="wrap">
            <BrandWordmark variant="stacked" tone="dark" />
            <h2>You have a building to run. Let staffing be one less thing fighting you.</h2>
            <p className="section-lead">
              See what happens when your schedules, staffing indicators, agency coordination, and employee communication
              finally work together.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/demo">
                Explore the Live Demo
              </Link>
              <PlanCheckoutButton plan="standard" className="btn btn-ghost">
                Start a 14-Day Trial
              </PlanCheckoutButton>
              <button className="btn btn-ghost" type="button" onClick={() => setShowWalkthroughForm((value) => !value)}>
                Schedule a 15-Minute Walkthrough
              </button>
            </div>
            <p className="trial-note trial-note-light">14-day free trial. Card required.</p>
            {showWalkthroughForm ? (
              <div className="contact-grid">
                <LeadCaptureForm idPrefix="contact" variant="page" defaultInterest={DEFAULT_LEAD_INTEREST} />
              </div>
            ) : (
              <p className="section-lead">
                Prefer email? Write to <a href="mailto:shannon@bigshiftenergy.app">shannon@bigshiftenergy.app</a>.
              </p>
            )}
          </div>
        </section>
      </main>

      <PublicFooter />

      <div className="mobile-cta">
        <Link className="btn btn-primary" to="/demo">
          Live Demo
        </Link>
        <PlanCheckoutButton plan="standard" className="btn btn-ghost">
          Start trial
        </PlanCheckoutButton>
      </div>

      {leadInterest ? <WalkthroughModal interest={leadInterest} onClose={() => setLeadInterest(null)} /> : null}
    </div>
  )
}

function FeaturePreview({ kind }: { kind: 'dashboard' | 'schedule' | 'monthly' }) {
  if (kind === 'schedule') return <SchedulePreview />
  if (kind === 'monthly') return <MonthlyPreview />
  return <DashboardPreview />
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
