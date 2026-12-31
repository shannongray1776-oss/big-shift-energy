import { useState } from 'react'
import { Link } from 'react-router-dom'
import BrandWordmark from '../components/BrandWordmark'
import LeadCaptureForm from '../components/LeadCaptureForm'
import { DashboardPreview, MonthlyPreview, SchedulePreview } from '../components/MarketingPreviews'
import PublicFooter from '../components/PublicFooter'
import PublicHeader from '../components/PublicHeader'
import WalkthroughModal from '../components/WalkthroughModal'
import { checkoutHrefForPlan, stripeUrlForPlan, type CheckoutPlan } from '../lib/checkout'
import {
  DEFAULT_LEAD_INTEREST,
  FOUNDING_LEAD_INTEREST,
  MULTI_FACILITY_LEAD_INTEREST,
  type LeadInterest,
} from '../lib/leads'

const PROBLEMS = [
  { title: 'Last-minute call-offs', body: 'A 5:40 AM text can undo a night of planning before the first med pass starts.' },
  { title: 'Unfilled shifts', body: 'Open holes hide in group chats until the floor is already short.' },
  { title: 'Manual PPD calculations', body: 'Census changes, hours move, and someone is still rebuilding the math by hand.' },
  { title: 'Staffing ratio deficiencies', body: 'A shift can look covered until RN, LPN, CNA, or night-hour checks are counted separately.' },
  { title: 'Excessive agency utilization', body: 'Agency fills the gap, then nobody can see how much of the building is running on outside hours.' },
  { title: 'Scheduling discrepancies', body: 'The paper sheet, the spreadsheet, and the floor are rarely looking at the same day.' },
  { title: 'Communication breakdowns', body: 'The useful sentence gets buried under screenshots, call-backs, and half-updated threads.' },
  { title: 'Administrative reporting demands', body: 'Survey week still turns into a scavenger hunt for zones or master monthly schedule printouts.' },
  { title: 'Limited operational visibility', body: 'Leadership cannot see census, PPD, agency hours, and open shifts in one live picture.' },
]

const AUDIENCES = [
  {
    title: 'Administrators and Executive Leadership',
    body: 'Gain visibility into staffing trends, agency utilization, and operational performance.',
  },
  {
    title: 'Directors and Assistant Directors of Nursing',
    body: 'Monitor staffing needs, review staffing calculations, coordinate coverage, and reduce administrative complexity.',
  },
  {
    title: 'Regional Clinical Leadership',
    body: 'Gain clearer insight into facility staffing operations. Each building keeps its own dedicated workspace.',
  },
  {
    title: 'RN Supervisors and Unit Managers',
    body: 'Access current staffing information, identify shortages, and coordinate changes directly from the floor.',
  },
  {
    title: 'Staffing Coordinators',
    body: 'Maintain organized schedules, process coverage requests, manage staffing changes, and identify upcoming needs.',
  },
  {
    title: 'Nursing Employees',
    body: 'Access schedules, request shifts, communicate with leadership, and receive important updates.',
  },
  {
    title: 'Agency Personnel',
    body: 'Access designated staffing opportunities and relevant information through appropriately restricted accounts.',
  },
]

const FAQS = [
  {
    q: 'Is Big Shift Energy specifically designed for nursing homes?',
    a: 'Yes. It is a staffing command center for skilled nursing and long-term care: daily schedules, PPD, ratios, agency hours, call-off logs, and zones or master monthly schedule printouts.',
  },
  {
    q: 'Do we need to replace our payroll system?',
    a: 'No. Big Shift Energy is designed to complement existing facility systems. It does not require an organization to replace payroll or clinical software.',
  },
  {
    q: 'Can supervisors access the platform from their phones?',
    a: 'Yes. Supervisors can review staffing, move coverage, and log call-offs from a phone. The web app is mobile-friendly and can be installed to a home screen.',
  },
  {
    q: 'Can we use our existing master schedule?',
    a: 'Yes. Facilities can upload a master schedule or start from a ready-made template, then roll the monthly schedule forward.',
  },
  {
    q: 'Can agency staff access the platform?',
    a: 'Yes. Agency accounts use a separate join path and see designated staffing opportunities without in-house PTO details.',
  },
  {
    q: 'Can employees request open shifts?',
    a: 'Yes. Employees can request pickups, swaps, and additional shifts. Leadership reviews those requests before the live board changes.',
  },
  {
    q: 'Does the platform support facility-specific staffing requirements?',
    a: 'Yes. Census-dependent calculations and configurable staffing minimums can reflect the building’s own RN, LPN, CNA, floor, and night-hour expectations.',
  },
  {
    q: 'Can we use Big Shift Energy across multiple facilities?',
    a: 'Yes. Multi-facility operators can run dedicated workspaces for each building. A centralized multi-facility dashboard is not part of the current product.',
  },
  {
    q: 'How does pricing work?',
    a: 'The first building is $199 per month flat, not per user, with a 14-day free trial and a card required. Annual billing is $1,990 per building per year. Each additional building is $100 per month. Groups can request personalized Multi-Facility pricing. The AI Staffing Assistant is an optional $99 per building per month add-on.',
  },
  {
    q: 'Who can join Founding Facilities?',
    a: 'Founding Facilities are hand-picked and by invitation only. Invited buildings receive 3 months free, then $150 per building per month for life.',
  },
  {
    q: 'How does onboarding work?',
    a: 'A facility can start setup online: plan, ratios and floor minimums, master schedule, then in-house and agency join codes. Founding buildings also get hands-on template help.',
  },
  {
    q: 'Can we export our staffing information?',
    a: 'Yes. Supported exports include daily staffing sheets, zones or master monthly schedule printouts, monthly Excel exports, call-off reports, hours breakdowns, and agency utilization summaries.',
  },
  {
    q: 'Does the public demo contain real employee information?',
    a: 'No. Oakridge Meadows is a fictional 96-bed building. The names, census, and messages are invented.',
  },
  {
    q: 'Is the mobile application available?',
    a: 'Android application submitted to the Google Play Store. Availability coming soon, pending approval. iPhone users can open the supported web application or add it to the home screen. An Apple App Store application has not been released.',
  },
]

export default function LandingPage() {
  const [leadInterest, setLeadInterest] = useState<LeadInterest | null>(null)

  return (
    <div className="site-shell marketing-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <PublicHeader current="home" />

      <main id="main">
        <section className="hero marketing-hero" id="hero">
          <div className="wrap hero-grid">
            <div>
              <p className="eyebrow">Staffing command center for skilled nursing</p>
              <h1>
                Take control of your staffing. Before your staffing takes <span className="amber-word">control</span> of
                you.
              </h1>
              <p className="hero-copy">
                Big Shift Energy is the staffing command center built specifically for skilled nursing and long-term
                care. Manage schedules, monitor staffing ratios and PPD, coordinate agency coverage, log call-offs, and
                keep your entire team connected — without the spreadsheets, endless group texts, and unnecessary
                administrative chaos.
              </p>
              <p className="brand-statement">Built by nursing leadership. Designed for the floor. Actively used in long-term care.</p>
              <div className="hero-actions">
                <Link className="btn btn-primary" to="/demo">
                  Explore the Live Demo
                </Link>
                <PlanCheckoutButton plan="standard" className="btn btn-navy">
                  Start 14-day trial
                </PlanCheckoutButton>
              </div>
            </div>
            <DashboardPreview />
          </div>
        </section>

        <section className="section ivory-section" id="problems" data-testid="landing-problems">
          <div className="wrap">
            <p className="eyebrow">The problem</p>
            <h2>Staffing a nursing home shouldn’t require a second full-time job.</h2>
            <p className="section-lead">
              Long-term care leaders are expected to manage resident care, regulatory compliance, employee concerns,
              admissions, operational emergencies, and staffing — frequently at the same time.
            </p>
            <p className="section-lead">
              Yet many facilities are still relying on disconnected spreadsheets, paper schedules, group texts, phone
              calls, and manual staffing calculations to keep their buildings running.
            </p>
            <div className="problem-grid">
              {PROBLEMS.map((item) => (
                <article className="problem-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
            <p className="closing-statement">
              The problem isn’t that nursing leaders aren’t working hard enough. It’s that they’re working with tools
              that weren’t designed for the realities of long-term care.
            </p>
          </div>
        </section>

        <section className="section" id="product" data-testid="landing-product">
          <div className="wrap">
            <p className="eyebrow">Product</p>
            <h2>One platform. One live staffing picture.</h2>
            <p className="section-lead">
              Big Shift Energy brings the moving pieces of long-term care staffing into one connected operational
              workspace. From the nursing office to the floor, everyone has access to the information they need to make
              faster, more informed decisions.
            </p>
            <div className="feature-block">
              <div>
                <h3>Live Staffing Dashboard</h3>
                <p>
                  Monitor census, staffing hours, PPD, configured staffing indicators, open shifts, agency utilization,
                  facility announcements, and notifications within one centralized workspace.
                </p>
              </div>
              <DashboardPreview />
            </div>
          </div>
        </section>

        <section className="section ivory-section" id="features" data-testid="landing-features">
          <div className="wrap">
            <p className="eyebrow">Features</p>
            <h2>The floor jobs, in one operational workspace.</h2>

            <article className="feature-block">
              <div>
                <h3>Daily Schedule Management</h3>
                <p>Manage staffing by shift, position, and floor.</p>
                <ul>
                  <li>Add staff, adjust entered hours, and move assignments</li>
                  <li>Process call-offs and review canceled shifts</li>
                  <li>Identify unfilled positions</li>
                  <li>Filter by floor, shift, agency status, and nursing position</li>
                  <li>Search for employees and use the Needs Only filter</li>
                </ul>
              </div>
              <SchedulePreview />
            </article>

            <article className="feature-copy">
              <h3>Staffing Intelligence</h3>
              <p>
                Census-dependent staffing calculations and configurable staffing minimums identify PPD shortfalls,
                shift-specific shortages, position-specific deficiencies, RN / LPN / CNA indicators, fractional hour
                gaps, and floor-specific coverage needs.
              </p>
              <p>
                Projected staffing hours, entered hours, and verified actual worked hours stay distinct. The software
                supports oversight. It does not independently guarantee regulatory compliance.
              </p>
            </article>

            <article className="feature-block">
              <div>
                <h3>Monthly Schedule Management</h3>
                <ul>
                  <li>Interactive monthly coverage calendars and daily PPD indicators</li>
                  <li>Open shifts by date, plus needs by position and shift</li>
                  <li>Remaining staffing needs from the current date forward</li>
                  <li>Master schedule uploads and monthly schedule rollover</li>
                  <li>Excel exports and printable daily staffing sheets</li>
                  <li>Print output as zones or master monthly schedule</li>
                </ul>
              </div>
              <MonthlyPreview />
            </article>

            <div className="feature-grid">
              <article className="feature-card">
                <h3>Agency Management</h3>
                <p>
                  Distinguish agency staffing from in-house staffing. Review agency hours, in-house hours, utilization
                  percentages, coverage opportunities, and agency-specific access permissions.
                </p>
              </article>
              <article className="feature-card">
                <h3>Call-Off and Attendance Management</h3>
                <p>
                  Employee attendance summaries, call-off logs, no-call/no-show documentation, chronological incident
                  logs, date-based filtering, and CSV reports support administrative oversight, HR coordination, and
                  internal quality improvement.
                </p>
              </article>
              <article className="feature-card">
                <h3>Shift Requests and PTO</h3>
                <p>
                  Centralized workflows for shift pickups, swaps, additional shift requests, paid and unpaid time-off
                  requests, administrative review, and request history.
                </p>
              </article>
              <article className="feature-card">
                <h3>Team Communication</h3>
                <p>
                  Facility announcements, organized team messaging, supported push notifications, and important staffing
                  updates keep the building on the same page.
                </p>
              </article>
              <article className="feature-card">
                <h3>Administrative Oversight</h3>
                <p>
                  Staff roster management, user account management, role-based access, notifications and change review,
                  available review and undo controls, and administrative reports.
                </p>
              </article>
              <article className="feature-card">
                <h3>Reporting and Exports</h3>
                <p>
                  Daily staffing sheets, zones or master monthly schedule printouts, monthly Excel exports, call-off
                  reports, staffing hours breakdowns, and agency utilization summaries.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="story" data-testid="landing-story">
          <div className="wrap founder-wrap">
            <p className="eyebrow">Our story</p>
            <h2>I didn’t set out to build a software company. I set out to make my own job manageable.</h2>
            <div className="founder-story">
              <p>
                I’m Shannon Gray, Assistant Director of Nursing working in long-term care.
              </p>
              <p>
                Like many nursing leaders, my responsibilities rarely fit neatly into a job description. Between clinical
                oversight, infection prevention, wound care, staff development, regulatory compliance, and the everyday
                realities of running a 93-bed nursing facility, staffing became one more responsibility that demanded an
                unreasonable amount of time and attention.
              </p>
              <p>
                I was constantly navigating spreadsheets, last-minute call-offs, agency coordination, staffing ratios,
                schedule changes, and endless messages trying to keep everyone on the same page.
              </p>
              <p>What frustrated me most wasn’t the work itself. It was how unnecessarily complicated the tools made it.</p>
              <p>
                I didn’t need another generic scheduling platform. I needed something that understood how a nursing home
                actually operates.
              </p>
              <p>
                Something that could tell me where I was short, what my staffing numbers looked like, which shifts needed
                coverage, and how changes affected the bigger picture — without requiring me to open five spreadsheets or
                make ten phone calls.
              </p>
              <p>So, I built it.</p>
              <p>
                Big Shift Energy started as a practical solution to a problem I was experiencing every single day. It
                wasn’t designed in a boardroom by people trying to imagine what nursing leaders might need. It was built
                from inside a working nursing facility, shaped by real staffing challenges, real operational demands, and
                the people responsible for keeping the building running.
              </p>
              <p>
                And honestly, I was tired of solving the same problems over and over again with tools that made them
                harder than they needed to be.
              </p>
              <p>
                Today, the software is actively being used in a skilled nursing facility, where its functionality
                continues to evolve alongside real-world needs.
              </p>
              <p>
                My goal is simple: give nursing leaders better tools, give employees better communication, and give
                healthcare organizations better visibility into their operations.
              </p>
              <p>
                Because the people responsible for caring for everyone else deserve technology that actually makes their
                lives easier.
              </p>
              <p className="founder-close">Built by nursing leadership. For nursing leadership.</p>
              <p className="founder-signoff">— Shannon Gray, ADON</p>
            </div>

            <figure className="founder-profile">
              <picture>
                <source
                  type="image/avif"
                  srcSet="/founder/shannon-gray-390.avif 390w, /founder/shannon-gray-640.avif 640w, /founder/shannon-gray-941.avif 941w"
                  sizes="(max-width: 720px) 88vw, 420px"
                />
                <source
                  type="image/webp"
                  srcSet="/founder/shannon-gray-390.webp 390w, /founder/shannon-gray-640.webp 640w, /founder/shannon-gray-941.webp 941w"
                  sizes="(max-width: 720px) 88vw, 420px"
                />
                <img
                  src="/founder/shannon-gray-640.jpg"
                  srcSet="/founder/shannon-gray-390.jpg 390w, /founder/shannon-gray-640.jpg 640w, /founder/shannon-gray-941.jpg 941w"
                  sizes="(max-width: 720px) 88vw, 420px"
                  width={640}
                  height={1137}
                  loading="lazy"
                  decoding="async"
                  alt="Shannon Gray, founder of Big Shift Energy and Assistant Director of Nursing at a 93-bed facility"
                />
              </picture>
              <figcaption>
                <strong>Shannon Gray</strong>
                <span>Founder of Big Shift Energy</span>
                <span>Assistant Director of Nursing | Infection Prevention Certified</span>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="section navy-section" id="implementation">
          <div className="wrap">
            <p className="eyebrow">Real-world implementation</p>
            <h2>Built in the real world. Not just for it.</h2>
            <p className="section-lead">
              Big Shift Energy is actively being used in a skilled nursing facility, where the platform continues to
              evolve around the operational demands of long-term care.
            </p>
            <p className="section-lead">
              Unlike solutions developed around hypothetical workflows, Big Shift Energy has been shaped by the everyday
              staffing challenges experienced by nursing leadership, supervisors, and healthcare employees.
            </p>
            <ul className="plain-list">
              <li>Active facility implementation</li>
              <li>Real-world product development</li>
              <li>Continuous improvement based on operational needs</li>
              <li>Facility-specific branding</li>
              <li>Dedicated facility workspaces</li>
              <li>Support for administrative and floor-level workflows</li>
            </ul>
            <p className="section-lead">
              Live operational information, employee identities, private communications, and confidential facility
              details stay out of the public site. Future verified testimonials and measurable results will be added only
              when they can be published accurately.
            </p>
          </div>
        </section>

        <section className="section ivory-section" id="audiences">
          <div className="wrap">
            <p className="eyebrow">Who it’s built for</p>
            <h2>Different responsibilities. One connected staffing platform.</h2>
            <div className="audience-grid">
              {AUDIENCES.map((item) => (
                <article className="audience-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="demo" data-testid="landing-demo">
          <div className="wrap">
            <p className="eyebrow">Live interactive demo</p>
            <h2>Don’t take our word for it. Take the controls.</h2>
            <p className="section-lead">
              Explore a fully interactive sample facility and experience how Big Shift Energy supports everyday staffing
              operations.
            </p>
            <p className="section-lead">
              No sales call. No registration required to explore the public demo. Just the ability to see how it works.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/demo">
                Launch Interactive Demo
              </Link>
            </div>
            <figure className="landing-reel-card" data-testid="landing-reel">
              <video
                controls
                playsInline
                preload="metadata"
                poster="/video-poster.png?v=c4"
                src="/bse-landing-reel.mp4?v=2"
              >
                Your browser does not support embedded video. Open the live demo to explore the product.
              </video>
              <figcaption>
                Product walkthrough. Captions are limited in the current reel; the interactive demo remains the full
                product tour. Audio does not play automatically.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="section ivory-section" id="why" data-testid="landing-benefits">
          <div className="wrap">
            <p className="eyebrow">Why Big Shift Energy</p>
            <h2>Healthcare staffing isn’t generic. Your software shouldn’t be either.</h2>
            <ul className="differentiator-list">
              <li>Developed by an active nursing leader</li>
              <li>Designed specifically around long-term care workflows</li>
              <li>Actively used in a real-world skilled nursing environment</li>
              <li>Census-dependent staffing intelligence</li>
              <li>Shift and floor-specific visibility</li>
              <li>Centralized scheduling and communication</li>
              <li>Agency and in-house staffing separation</li>
              <li>Accessible supervisory workflows</li>
              <li>Administrative review and reporting</li>
              <li>Straightforward pricing</li>
            </ul>
            <p className="section-lead">
              Big Shift Energy is designed to complement existing facility systems rather than require an organization to
              replace its entire payroll or clinical software infrastructure. No unsupported integration claims are made
              here.
            </p>
          </div>
        </section>

        <section className="section" id="pricing">
          <div className="wrap">
            <p className="eyebrow">Pricing</p>
            <h2>Straightforward pricing. No unnecessary complications.</h2>
            <p className="section-lead">
              Healthcare organizations deserve practical staffing tools with predictable pricing. Big Shift Energy is
              designed to deliver meaningful operational value without unnecessarily complicated software contracts.
            </p>
            <div className="price-grid">
              <article className="price-card featured">
                <p className="spotlight-badge">Self-serve</p>
                <h3>Standard</h3>
                <p className="price">$199/mo</p>
                <p>Flat per building, not per user. 14-day free trial, card required.</p>
                <ul>
                  <li>Unlimited Admin and Floor Supervisor logins</li>
                  <li>Live PPD and configured staffing ratios</li>
                  <li>Regular vs. agency hours</li>
                  <li>Call-off log and zones or master monthly schedule PDFs</li>
                  <li>Shift requests, PTO review, announcements, and team chat</li>
                </ul>
                <PlanCheckoutButton plan="standard" className="btn btn-primary">
                  Start 14-day trial
                </PlanCheckoutButton>
              </article>
              <article className="price-card">
                <h3>Annual</h3>
                <p className="price">$1,990/yr</p>
                <p>Per building. Two months free compared with monthly billing.</p>
                <ul>
                  <li>Same Standard workspace for one building</li>
                  <li>$1,990 per year instead of $2,388</li>
                  <li>14-day free trial, card required</li>
                </ul>
                <PlanCheckoutButton plan="standard" className="btn btn-navy">
                  Start 14-day trial
                </PlanCheckoutButton>
              </article>
              <article className="price-card">
                <h3>Additional buildings</h3>
                <p className="price">$100/mo</p>
                <p>Each additional building is $100 per month. The first building stays $199/mo flat.</p>
                <ul>
                  <li>2 buildings = $299/mo</li>
                  <li>3 buildings = $399/mo</li>
                  <li>Each building keeps its own workspace</li>
                </ul>
                <button className="btn btn-ghost" type="button" onClick={() => setLeadInterest(MULTI_FACILITY_LEAD_INTEREST)}>
                  Discuss multi-building
                </button>
              </article>
              <article className="price-card">
                <h3>AI Staffing Assistant</h3>
                <p className="price">$99/mo</p>
                <p>Optional add-on, per building. Connects agency portal confirmations such as AllShifts and Eshyft.</p>
                <ul>
                  <li>Optional add-on to Standard or Annual</li>
                  <li>Agency confirmation follow-up in the staffing workspace</li>
                  <li>Does not replace facility review of agency fills</li>
                </ul>
                <button className="btn btn-ghost" type="button" onClick={() => setLeadInterest(DEFAULT_LEAD_INTEREST)}>
                  Ask about the add-on
                </button>
              </article>
              <article className="price-card">
                <p className="spotlight-badge">By invitation</p>
                <h3>Founding Facilities</h3>
                <p className="price">3 months free</p>
                <p>Hand-picked only. Then $150 per building per month for life.</p>
                <ul>
                  <li>Invitation required</li>
                  <li>Hands-on onboarding for invited buildings</li>
                  <li>Locked-in founding rate after the free period</li>
                </ul>
                <button className="btn btn-navy" type="button" onClick={() => setLeadInterest(FOUNDING_LEAD_INTEREST)}>
                  Claim a Founding spot
                </button>
              </article>
            </div>
            <div className="multi-facility-line">
              <div>
                <h3>Multi-Facility</h3>
                <p>
                  Personalized pricing for groups based on their specific needs. Tell us how many buildings you run and
                  we will build a plan with you.
                </p>
              </div>
              <div className="hero-actions">
                <button className="btn btn-primary" type="button" onClick={() => setLeadInterest(MULTI_FACILITY_LEAD_INTEREST)}>
                  Build your plan
                </button>
                <a className="btn btn-ghost" href="mailto:shannon@bigshiftenergy.app">
                  Contact us
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="section ivory-section" id="mobile">
          <div className="wrap">
            <p className="eyebrow">Mobile accessibility</p>
            <h2>Staffing doesn’t stop when you leave the office.</h2>
            <p className="section-lead">
              Whether you’re managing coverage from the nursing office, coordinating a call-off from home, or checking
              staffing directly from the floor, Big Shift Energy is designed to keep your team connected.
            </p>
            <ul className="plain-list">
              <li>Mobile-friendly access</li>
              <li>Supported push notifications</li>
              <li>Installable application functionality</li>
              <li>Facility announcements</li>
              <li>Scheduling updates</li>
              <li>Open-shift notifications</li>
              <li>Cross-device communication</li>
            </ul>
            <p className="section-lead">
              Android application submitted to the Google Play Store. Availability coming soon, pending approval.
            </p>
            <p className="section-lead">
              iPhone access is through the supported web application or the home-screen installation process. An Apple
              App Store application has not been released.
            </p>
          </div>
        </section>

        <section className="section" id="trust">
          <div className="wrap">
            <p className="eyebrow">Security, privacy, and enterprise credibility</p>
            <h2>Clear access. Clear ownership. No inflated claims.</h2>
            <div className="feature-grid">
              <article className="feature-card">
                <h3>Role-based access</h3>
                <p>Admin, supervisor, in-house, and agency accounts see the workflows that belong to their role.</p>
              </article>
              <article className="feature-card">
                <h3>Facility-specific environments</h3>
                <p>Each building keeps a dedicated workspace and its own join paths.</p>
              </article>
              <article className="feature-card">
                <h3>Account management</h3>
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
                <h3>Data ownership and export</h3>
                <p>Facilities can export staffing sheets, schedules, call-off reports, and hours summaries.</p>
              </article>
            </div>
            <p className="section-lead">
              Questions about implementation, security, or organizational deployment:{' '}
              <a href="mailto:shannon@bigshiftenergy.app">shannon@bigshiftenergy.app</a>. Read the{' '}
              <Link to="/privacy">privacy policy</Link> and <Link to="/terms">terms of service</Link>.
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
                <article className="faq-item" key={item.q}>
                  <h3>{item.q}</h3>
                  <p>{item.a}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section navy-section final-cta" id="contact">
          <div className="wrap">
            <BrandWordmark variant="stacked" tone="dark" />
            <h2>You have a building to run. Let staffing be one less thing fighting you.</h2>
            <p className="section-lead">
              See what happens when your schedules, staffing indicators, agency coordination, and team communication
              finally work together.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/demo">
                Explore the Live Demo
              </Link>
              <PlanCheckoutButton plan="standard" className="btn btn-ghost">
                Start 14-day trial
              </PlanCheckoutButton>
              <button className="btn btn-ghost" type="button" onClick={() => setLeadInterest(DEFAULT_LEAD_INTEREST)}>
                Schedule a 15-Minute Walkthrough
              </button>
            </div>
            <div className="contact-grid">
              <LeadCaptureForm idPrefix="contact" variant="page" defaultInterest={DEFAULT_LEAD_INTEREST} />
            </div>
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
