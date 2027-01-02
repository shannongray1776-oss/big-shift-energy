import { viewLabel, type AppView, type MembershipRole } from '../lib/accessViews'

export default function ViewToggle({
  views,
  view,
  role,
  onChange,
}: {
  views: AppView[]
  view: AppView
  role?: MembershipRole
  onChange: (next: AppView) => void
}) {
  if (views.length < 2) return null
  const options = views.filter((item) => item !== 'agency')
  return (
    <div className="switcher view-toggle hp-view-switch" role="group" aria-label="Application view" data-testid="view-toggle">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={`text-tab${view === option ? ' active' : ''}`}
          aria-pressed={view === option}
          data-testid={`view-${option}`}
          onClick={() => onChange(option)}
        >
          {viewLabel(option, role)}
        </button>
      ))}
    </div>
  )
}
