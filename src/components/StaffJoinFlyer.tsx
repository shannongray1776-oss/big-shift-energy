import BrandMark from './BrandMark'
import QrCodeSvg from './QrCodeSvg'

export default function StaffJoinFlyer({
  facilityName,
  joinCode,
  joinUrl,
}: {
  facilityName: string
  joinCode: string
  joinUrl: string
}) {
  return (
    <article className="staff-flyer print-root" data-testid="staff-join-flyer">
      <header className="staff-flyer-head">
        <BrandMark size={36} />
        <div>
          <p className="eyebrow">Big Shift Energy</p>
          <h2>Staff Schedule &amp; Open Shift Pickup</h2>
        </div>
      </header>
      <p className="staff-flyer-facility">{facilityName || 'Your facility'}</p>
      <p className="staff-flyer-copy">
        Scan the code or enter the join code to see the live schedule and pick up open shifts from your phone.
      </p>
      <div className="staff-flyer-qr">
        <QrCodeSvg value={joinUrl} size={220} />
      </div>
      <p className="staff-flyer-code tabular" data-testid="staff-join-code">
        {joinCode}
      </p>
      <p className="staff-flyer-url">{joinUrl}</p>
      <ol className="staff-flyer-steps">
        <li>Open the camera and scan the QR code.</li>
        <li>Confirm your name and role with the scheduler.</li>
        <li>Pick up an open shift. The board updates for the whole building.</li>
      </ol>
    </article>
  )
}
