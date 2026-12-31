import { Link } from 'react-router-dom'
import PublicFooter from '../components/PublicFooter'
import PublicHeader from '../components/PublicHeader'

export default function SignInPage() {
  return (
    <div className="site-shell marketing-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <PublicHeader current="signin" />
      <main id="main" className="wrap legal-main">
        <p className="eyebrow">Sign in</p>
        <h1>Facility access stays with the building.</h1>
        <p className="section-lead">
          Big Shift Energy does not offer a public sign-in that opens a live facility workspace. Staff, agency, and
          admin access is issued by the facility through its own invite links.
        </p>
        <p className="section-lead">
          Visitors can explore the fictional Oakridge Meadows demo without an account. Facility teams should use the
          join link provided by their scheduler or administrator.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/demo">
            Explore the Live Demo
          </Link>
          <a className="btn btn-navy" href="mailto:shannon@bigshiftenergy.app">
            Contact support
          </a>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
