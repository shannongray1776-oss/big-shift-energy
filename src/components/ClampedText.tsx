import { useEffect, useRef, useState } from 'react'

export default function ClampedText({
  text,
  lines = 3,
  testId = 'see-more',
}: {
  text: string
  lines?: number
  testId?: string
}) {
  const bodyRef = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const [seenText, setSeenText] = useState(text)
  if (seenText !== text) {
    setSeenText(text)
    setExpanded(false)
  }

  useEffect(() => {
    const el = bodyRef.current
    if (!el) return undefined

    function measure() {
      if (expanded || !bodyRef.current) return
      setOverflows(bodyRef.current.scrollHeight > bodyRef.current.clientHeight + 1)
    }

    measure()
    const frame = window.requestAnimationFrame(measure)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      window.cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [text, expanded, lines])

  return (
    <div className="clamped-copy">
      <p
        ref={bodyRef}
        className={expanded ? 'expanded' : 'clamped'}
        style={expanded ? undefined : { WebkitLineClamp: lines, lineClamp: lines }}
      >
        {text}
      </p>
      {overflows ? (
        <button
          type="button"
          className="see-more"
          data-testid={testId}
          onClick={(event) => {
            event.stopPropagation()
            setExpanded((current) => !current)
          }}
        >
          {expanded ? 'Show less' : 'See more'}
        </button>
      ) : null}
    </div>
  )
}
