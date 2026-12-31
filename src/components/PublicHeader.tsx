import { useState } from 'react'
import { Link } from 'react-router-dom'
import BrandWordmark from './BrandWordmark'

const NAV = [
  { href: '/#product', label: 'Product' },
  { href: '/#features', label: 'Features' },
  { href: '/#story', label: 'Our Story' },
  { href: '/#pricing', label: 'Pricing' },
] as const

export default function PublicHeader({ current }: { current?: 'home' | 'signin' | 'legal' }) {
  const [open, setOpen] = useState(false)

  return (
    <header className="site-header">
      <div className="wrap site-header-inner">
        <Link className="brand" to="/" aria-label="Big Shift Energy home">
          <BrandWordmark variant="horizontal" tone="dark" />
        </Link>
        <button
          className="menu-btn"
          type="button"
          aria-expanded={open}
          aria-controls="public-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
        <nav
          id="public-nav"
          className={`nav-links${open ? ' is-open' : ''}`}
          aria-label="Primary"
        >
          {NAV.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <Link className="btn btn-ghost btn-small" to="/demo" onClick={() => setOpen(false)}>
            Live Demo
          </Link>
          <Link
            className={`btn btn-ghost btn-small${current === 'signin' ? ' is-active' : ''}`}
            to="/signin"
            onClick={() => setOpen(false)}
          >
            Sign In
          </Link>
          <Link className="btn btn-primary btn-small" to="/onboarding" onClick={() => setOpen(false)}>
            Get Started
          </Link>
        </nav>
      </div>
    </header>
  )
}
