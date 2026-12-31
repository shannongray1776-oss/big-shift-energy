interface BrandMarkProps {
  size?: number
  title?: string
}

export default function BrandMark({ size = 27, title = 'Big Shift Energy' }: BrandMarkProps) {
  return (
    <img
      className="brand-mark"
      src="/brand/app-icon.png?v=c4"
      width={size}
      height={size}
      alt={title}
    />
  )
}
