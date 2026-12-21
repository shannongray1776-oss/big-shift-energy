import { useEffect, type ReactNode } from 'react'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
  labelledBy?: string
  actions?: ReactNode
  hideHeader?: boolean
  className?: string
}

export default function Modal({
  title,
  onClose,
  children,
  wide = false,
  labelledBy = 'modal-title',
  actions,
  hideHeader = false,
  className,
}: ModalProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className={`modal-card${wide ? ' wide' : ''}${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(event) => event.stopPropagation()}
      >
        {hideHeader ? (
          <h2 id={labelledBy} className="sr-only">
            {title}
          </h2>
        ) : (
          <div className="modal-head">
            <h2 id={labelledBy}>{title}</h2>
            <div className="modal-head-actions">
              {actions}
              <button className="btn btn-ghost btn-small" type="button" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
