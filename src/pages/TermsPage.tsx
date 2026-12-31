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
          Founding Pilot: the first five eligible facilities may receive 90 days free, then $150 per facility per month
          at the locked-in founding rate, subject to written terms confirmed during onboarding. There is no obligation
          during the pilot period beyond those stated terms.
        </p>
        <p>
          Launch Plan: $105 per facility per month for the first three months, then $199 per facility per month.
          Multi-facility pricing is confirmed during inquiry.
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
