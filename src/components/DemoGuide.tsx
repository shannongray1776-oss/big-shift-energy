const STEPS = [
  {
    title: 'Review the live dashboard',
    body: 'Start on Dashboard. Census, live PPD, ratios, open needs, announcements, and chat sit in one workspace.',
    tab: 'dashboard',
  },
  {
    title: 'Identify a staffing shortage',
    body: 'Open Daily Schedule and look for NEED rows. A hole appears only when a configured minimum is missed.',
    tab: 'board',
  },
  {
    title: 'Explore PPD and staffing ratios',
    body: 'Use the health bar to open the PPD and ratio breakdown for the selected day.',
    tab: 'board',
    openHealth: true,
  },
  {
    title: 'Approve a fictional shift pickup',
    body: 'Open Shift Requests and approve a sample pickup. The live board updates from that approval.',
    tab: 'requests',
  },
  {
    title: 'Review the resulting schedule',
    body: 'Return to Daily Schedule and confirm the approved staff member landed on the board.',
    tab: 'board',
  },
  {
    title: 'Explore monthly staffing needs',
    body: 'Open Monthly Schedule to see open shifts by date, position, and remaining needs.',
    tab: 'calendar',
  },
  {
    title: 'Explore agency and employee views',
    body: 'Use the role switcher to compare Admin, Supervisor, Staff, and Agency views.',
    tab: 'dashboard',
  },
  {
    title: 'Review administrative reporting',
    body: 'Open Call-Offs, then Generate PDF for the zones or master monthly schedule printout.',
    tab: 'calloffs',
  },
] as const

export default function DemoGuide({
  step,
  onStep,
  onClose,
  onGo,
}: {
  step: number
  onStep: (next: number) => void
  onClose: () => void
  onGo: (tab: string, openHealth?: boolean) => void
}) {
  const current = STEPS[step]
  if (!current) return null

  return (
    <aside className="demo-guide" data-testid="demo-guide" aria-label="Optional demo walkthrough">
      <p className="demo-guide-kicker">
        Optional walkthrough · {step + 1} of {STEPS.length}
      </p>
      <h2>{current.title}</h2>
      <p>{current.body}</p>
      <div className="demo-guide-actions">
        <button type="button" className="btn btn-ghost btn-small" onClick={() => onGo(current.tab, 'openHealth' in current)}>
          Show this step
        </button>
        <button
          type="button"
          className="btn btn-primary btn-small"
          onClick={() => (step + 1 < STEPS.length ? onStep(step + 1) : onClose())}
        >
          {step + 1 < STEPS.length ? 'Next' : 'Finish'}
        </button>
        <button type="button" className="plain" onClick={onClose}>
          Close guide
        </button>
      </div>
    </aside>
  )
}
