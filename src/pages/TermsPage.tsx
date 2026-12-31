import PublicFooter from '../components/PublicFooter'
import PublicHeader from '../components/PublicHeader'

export default function TermsPage() {
  return (
    <div className="site-shell marketing-shell">
      <PublicHeader current="legal" />
      <main id="main" className="wrap legal-main">
        <p className="eyebrow">Terms of service</p>
        <h1>Using the public site, demo, and pilot.</h1>
        <p>
          The public website and interactive demo are provided so nursing leaders can evaluate Big Shift Energy. Demo
          data is fictional and isolated from production facilities.
        </p>
        <p>
          Standard: the first building is $199 per month flat, not per user. A 14-day free trial is available, and a card
          is required. Annual billing is $1,990 per building per year. Each additional building is $100 per month.
          Multi-Facility groups can request personalized pricing based on their specific needs.
        </p>
        <p>
          AI Staffing Assistant is an optional add-on at $99 per building per month. It connects agency portal
          confirmations such as AllShifts and Eshyft.
        </p>
        <p>
          Founding Facilities are hand-picked and by invitation only. Invited buildings receive 3 months free, then $150
          per building per month for life, subject to written terms confirmed during onboarding.
        </p>
        <p>
          Big Shift Energy supports staffing oversight. It does not replace a facility’s duty to verify staffing
          requirements and regulatory compliance. Checkout or inquiry does not grant access to another organization’s
          workspace.
        </p>
        <p>
          Questions: <a href="mailto:shannon@bigshiftenergy.app">shannon@bigshiftenergy.app</a>
        </p>
      </main>
      <PublicFooter />
    </div>
  )
}
