import { Link } from 'react-router-dom'
import BrandWordmark from './BrandWordmark'

export default function AndroidBillingNotice() {
  return (
    <div className="site-shell join-shell auth-safe" data-testid="android-billing-notice">
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link className="brand" to="/app" aria-label="Big Shift Energy">
            <BrandWordmark variant="horizontal" tone="dark" />
          </Link>
        </div>
      </header>
      <main className="wrap join-main">
        <p className="eyebrow">Building access</p>
        <h1>This Android app is for signed-in staffing work.</h1>
        <p>
          Facility setup and subscription changes stay on the Big Shift Energy website, handled by the building owner.
          Sign in here with the email and password for your building account.
        </p>
        <div className="form-actions">
          <Link className="btn btn-primary" to="/login">
            Sign in
          </Link>
          <Link className="btn btn-ghost" to="/app">
            Open the building
          </Link>
        </div>
      </main>
    </div>
  )
}
