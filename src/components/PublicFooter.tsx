import { Link } from 'react-router-dom'
import { shouldHidePurchaseUi } from '../lib/androidApp'
import BrandWordmark from './BrandWordmark'
import LegalFooter from './LegalFooter'

export default function PublicFooter() {
  const hidePurchase = shouldHidePurchaseUi()
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid footer-grid-4">
        <div className="footer-brand">
          <BrandWordmark variant="stacked" tone="dark" />
          <p>The staffing command center built specifically for skilled nursing and long-term care.</p>
        </div>
        <nav aria-label="Product">
          <h2>Product</h2>
          <a href="/#product">Product Overview</a>
          <a href="/#features">Features</a>
          <a href="/#ai-assistant">AI Staffing Assistant</a>
          {hidePurchase ? null : <a href="/#pricing">Pricing</a>}
          <Link to="/demo">Interactive Demo</Link>
        </nav>
        <nav aria-label="Company">
          <h2>Company</h2>
          <a href="/#story">Our Story</a>
          <a href="/#contact">Contact</a>
          <a href="/#contact">Schedule a Walkthrough</a>
          <a href="mailto:shannon@bigshiftenergy.app">Customer Support</a>
        </nav>
        <nav aria-label="Existing customers">
          <h2>Existing Customers</h2>
          <Link to="/login">Sign In</Link>
          <a href="/#mobile">Installation Instructions</a>
          <a href="mailto:shannon@bigshiftenergy.app">Support</a>
        </nav>
        <nav aria-label="Legal">
          <h2>Legal</h2>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms of Service</Link>
        </nav>
      </div>
      <div className="wrap footer-bottom">
        <p>The public demo uses fictional Oakridge Meadows sample data.</p>
        <LegalFooter />
        <p>© {new Date().getFullYear()} Big Shift Energy</p>
      </div>
    </footer>
  )
}
