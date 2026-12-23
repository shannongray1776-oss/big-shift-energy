import { Link, useParams } from 'react-router-dom'
import BrandMark from '../components/BrandMark'

export default function JoinPage() {
  const { code = '' } = useParams()
  const joinCode = decodeURIComponent(code).toUpperCase()

  return (
    <div className="site-shell join-shell">
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link className="brand" to="/">
            <BrandMark size={27} />
            <span>Big Shift Energy</span>
          </Link>
        </div>
      </header>
      <main className="wrap join-main">
        <p className="eyebrow">Staff join</p>
        <h1>Staff Schedule &amp; Open Shift Pickup</h1>
        <p className="hero-copy">
          You scanned a facility join code. Give this code to your scheduler so they can add you to the live board.
        </p>
        <p className="staff-flyer-code tabular">{joinCode || 'BSE-0000'}</p>
        <Link className="btn btn-primary" to="/">
          Back to Big Shift Energy
        </Link>
      </main>
    </div>
  )
}
