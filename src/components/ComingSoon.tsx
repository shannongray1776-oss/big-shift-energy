import BrandWordmark from './BrandWordmark'

export default function ComingSoon() {
  return (
    <div className="site-shell join-shell auth-safe" data-testid="coming-soon">
      <header className="site-header">
        <div className="wrap site-header-inner">
          <span className="brand">
            <BrandWordmark variant="horizontal" tone="dark" />
          </span>
        </div>
      </header>
      <main className="wrap join-main">
        <p className="eyebrow">Big Shift Energy</p>
        <h1>Coming soon — sign-in opens shortly</h1>
        <p className="hero-copy">Building sign-in is not open yet. The public site and demo stay available.</p>
      </main>
    </div>
  )
}
