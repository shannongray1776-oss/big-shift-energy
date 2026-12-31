import PublicFooter from '../components/PublicFooter'
import PublicHeader from '../components/PublicHeader'

export default function PrivacyPage() {
  return (
    <div className="site-shell marketing-shell">
      <PublicHeader current="legal" />
      <main id="main" className="wrap legal-main">
        <p className="eyebrow">Privacy policy</p>
        <h1>How Big Shift Energy handles information.</h1>
        <p>
          This public website collects inquiry details that a visitor chooses to submit, such as name, role, facility,
          work email, phone, and a short note. Those inquiries go to shannon@bigshiftenergy.app so the team can follow
          up.
        </p>
        <p>
          The public demo uses fictional Oakridge Meadows sample data stored in the browser. It is isolated from
          production facility environments.
        </p>
        <p>
          Facility workspaces hold operational staffing information for that building. Access is role-based. Public
          pages do not display live employee identities, resident information, or confidential facility records.
        </p>
        <p>
          Big Shift Energy does not publish unsupported claims about HIPAA certification, SOC 2, independent audits, or
          guaranteed regulatory compliance. Facilities remain responsible for their own privacy and compliance programs.
        </p>
        <p>
          Questions: <a href="mailto:shannon@bigshiftenergy.app">shannon@bigshiftenergy.app</a>
        </p>
      </main>
      <PublicFooter />
    </div>
  )
}
