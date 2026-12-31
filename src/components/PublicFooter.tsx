import { Link } from 'react-router-dom'
import BrandWordmark from './BrandWordmark'
import LegalFooter from './LegalFooter'

export default function PublicFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <BrandWordmark variant="stacked" tone="dark" />
          <p>The staffing command center built specifically for skilled nursing and long-term care.</p>
          <p className="footer-statement">Built by nursing leadership. Designed for the realities of long-term care.</p>
        </div>
        <nav aria-label="Product">
          <h2>Product</h2>
          <a href="/#product">Product overview</a>
          <a href="/#features">Features</a>
          <a href="/#pricing">Pricing</a>
          <Link to="/demo">Interactive demo</Link>
        </nav>
        <nav aria-label="Company">
          <h2>Company</h2>
          <a href="/#story">Founder story</a>
          <a href="mailto:shannon@bigshiftenergy.app">Customer support</a>
          <a href="mailto:shannon@bigshiftenergy.app">Contact</a>
          <Link to="/signin">Sign in</Link>
        </nav>
        <nav aria-label="Legal">
          <h2>Legal</h2>
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of service</Link>
        </nav>
      </div>
      <div className="wrap footer-bottom">
        <p>Sample demo data only. Oakridge Meadows is a fictional facility.</p>
        <LegalFooter />
        <p>© {new Date().getFullYear()} Big Shift Energy</p>
      </div>
    </footer>
  )
}
