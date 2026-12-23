import { useEffect, useState } from 'react'
import { qrSvgMarkup } from '../lib/qr'

export default function QrCodeSvg({ value, size = 196 }: { value: string; size?: number }) {
  const [markup, setMarkup] = useState('')

  useEffect(() => {
    let cancelled = false
    void qrSvgMarkup(value, size).then((svg) => {
      if (!cancelled) setMarkup(svg)
    })
    return () => {
      cancelled = true
    }
  }, [value, size])

  if (!markup) {
    return <div className="qr-placeholder" style={{ width: size, height: size }} aria-hidden="true" />
  }

  return (
    <div
      className="qr-svg"
      data-testid="staff-join-qr"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}
