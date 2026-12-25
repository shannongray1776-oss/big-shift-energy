import type { ReactNode } from 'react'

export default function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="page-panel-head">
      <div>
        {kicker ? <p className="dash-section-kicker">{kicker}</p> : null}
        <h2>{title}</h2>
        {description ? <p className="page-panel-copy">{description}</p> : null}
      </div>
      {actions ? <div className="dash-panel-actions">{actions}</div> : null}
    </header>
  )
}
