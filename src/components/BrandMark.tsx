interface BrandMarkProps {
  size?: number
  title?: string
  wordmark?: boolean
}

export default function BrandMark({ size = 27, title = 'Big Shift Energy', wordmark = false }: BrandMarkProps) {
  return (
    <>
      <img
        className="brand-mark"
        src="/brand/bse-icon.png?v=3"
        width={size}
        height={size}
        alt={wordmark ? '' : title}
      />
      {wordmark ? <span className="brand-wordmark">{title}</span> : null}
    </>
  )
}
