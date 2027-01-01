import { useEffect, useRef, useState, type PointerEvent } from 'react'

function canvasPoint(canvas: HTMLCanvasElement, event: PointerEvent<HTMLCanvasElement>) {
  const rect = canvas.getBoundingClientRect()
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  }
}

export default function SignaturePad({
  defaultName = '',
  onChange,
}: {
  defaultName?: string
  onChange: (png: string, kind: 'drawn' | 'typed') => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const strokes = useRef<{ x: number; y: number }[][]>([])
  const current = useRef<{ x: number; y: number }[]>([])
  const [mode, setMode] = useState<'drawn' | 'typed'>('drawn')
  const [typed, setTyped] = useState(defaultName)
  const [preview, setPreview] = useState('')

  function emit(png: string) {
    setPreview(png)
    onChange(png, mode)
  }

  function redraw() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#07294A'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    for (const stroke of strokes.current) {
      ctx.beginPath()
      stroke.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y)
        else ctx.lineTo(point.x, point.y)
      })
      ctx.stroke()
    }
    emit(strokes.current.length ? canvas.toDataURL('image/png') : '')
  }

  function renderTyped(name: string) {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#07294A'
    ctx.font = '42px "Segoe Script", "Snell Roundhand", "Apple Chancery", cursive'
    ctx.fillText(name, 16, 68)
    emit(name.trim() ? canvas.toDataURL('image/png') : '')
  }

  useEffect(() => {
    if (mode === 'typed') renderTyped(typed)
    else redraw()
  }, [mode])

  return (
    <div className="signature-pad" data-testid="signature-pad">
      <div className="signature-pad-actions">
        <button type="button" className={mode === 'drawn' ? 'btn btn-navy btn-small' : 'btn btn-ghost btn-small'} onClick={() => setMode('drawn')}>Draw</button>
        <button type="button" className={mode === 'typed' ? 'btn btn-navy btn-small' : 'btn btn-ghost btn-small'} onClick={() => setMode('typed')}>Type name</button>
      </div>
      {mode === 'typed' ? (
        <input
          value={typed}
          data-testid="signature-typed-name"
          onChange={(event) => {
            setTyped(event.target.value)
            renderTyped(event.target.value)
          }}
        />
      ) : null}
      <canvas
        ref={canvasRef}
        width={560}
        height={140}
        data-testid="signature-canvas"
        onPointerDown={(event) => {
          if (mode !== 'drawn') return
          event.preventDefault()
          drawing.current = true
          current.current = [canvasPoint(event.currentTarget, event)]
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (!drawing.current || mode !== 'drawn') return
          event.preventDefault()
          const point = canvasPoint(event.currentTarget, event)
          const ctx = event.currentTarget.getContext('2d')
          const last = current.current[current.current.length - 1]
          if (ctx && last) {
            ctx.strokeStyle = '#07294A'
            ctx.lineWidth = 2.4
            ctx.beginPath()
            ctx.moveTo(last.x, last.y)
            ctx.lineTo(point.x, point.y)
            ctx.stroke()
          }
          current.current.push(point)
        }}
        onPointerUp={(event) => {
          if (!drawing.current) return
          drawing.current = false
          if (current.current.length) strokes.current.push(current.current)
          current.current = []
          emit(event.currentTarget.toDataURL('image/png'))
        }}
      />
      <div className="signature-pad-actions">
        <button type="button" className="btn btn-ghost btn-small" data-testid="signature-clear" onClick={() => {
          strokes.current = []
          const canvas = canvasRef.current
          canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
          if (mode === 'typed') setTyped('')
          emit('')
        }}>Clear</button>
        <button type="button" className="btn btn-ghost btn-small" data-testid="signature-redo" onClick={() => {
          if (mode === 'typed') renderTyped(typed || defaultName)
          else {
            strokes.current.pop()
            redraw()
          }
        }}>Redo</button>
      </div>
      {preview ? <img className="signature-preview" src={preview} alt="Signature preview" /> : <p className="muted">Preview appears here.</p>}
    </div>
  )
}
