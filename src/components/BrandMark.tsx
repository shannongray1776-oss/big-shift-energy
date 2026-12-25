interface BrandMarkProps {
  size?: number
  title?: string
}

export default function BrandMark({ size = 27, title = 'Big Shift Energy' }: BrandMarkProps) {
  return (
    <img
      className="brand-mark"
      src="/brand/bse-icon.png?v=3"
      width={size}
      height={size}
      alt={title}
    />
  )
}
