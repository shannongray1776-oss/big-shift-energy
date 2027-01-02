import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { shouldHidePurchaseUi } from '../lib/androidApp'
import BrandWordmark from './BrandWordmark'

const NAV = [
  { href: '/#product', id: 'product', label: 'Product' },
  { href: '/#features', id: 'features', label: 'Features' },
  { href: '/#story', id: 'story', label: 'Our Story' },
  { href: '/#pricing', id: 'pricing', label: 'Pricing' },
] as const

export default function PublicHeader({ current }: { current?: 'home' | 'signin' | 'legal' }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('')
  const hidePurchase = shouldHidePurchaseUi()
  const nav = hidePurchase ? NAV.filter((item) => item.id !== 'pricing') : NAV

  useEffect(() => {
    if (current !== 'home') return
    const ids = NAV.map((item) => item.id)
    const nodes = ids
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => Boolean(node))
    if (!nodes.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (visible?.target.id) setActive(visible.target.id)
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0.15, 0.35, 0.6] },
    )
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [current])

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
        <nav id="public-nav" className={`nav-links${open ? ' is-open' : ''}`} aria-label="Primary">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={active === item.id ? 'is-active' : undefined}
              aria-current={active === item.id ? 'true' : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <Link className="btn btn-ghost btn-small" to="/demo" onClick={() => setOpen(false)}>
            Live Demo
          </Link>
          <Link
            className={`btn btn-ghost btn-small${current === 'signin' ? ' is-active' : ''}`}
            to="/login"
            onClick={() => setOpen(false)}
          >
            Sign In
          </Link>
          {hidePurchase ? null : (
            <Link className="btn btn-primary btn-small" to="/onboarding?plan=standard" onClick={() => setOpen(false)}>
              Get Started
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
