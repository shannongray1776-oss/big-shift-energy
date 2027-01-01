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
        src="/brand/app-icon.png?v=c4"
        width={size}
        height={size}
        alt={wordmark ? '' : title}
      />
      {wordmark ? <span className="brand-wordmark-text">{title}</span> : null}
    </>
  )
}
