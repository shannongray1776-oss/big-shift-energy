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
          Existing customers can sign in with the email and password for their building account. Staff, agency, and admin
          access is issued by the facility through its own invite links.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/login">
            Sign In
          </Link>
          <Link className="btn btn-navy" to="/demo">
            Explore the Live Demo
          </Link>
          <a className="btn btn-ghost" href="mailto:shannon@bigshiftenergy.app">
            Contact support
          </a>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
