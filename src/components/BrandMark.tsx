interface BrandMarkProps {
  size?: number
  title?: string
}

export default function BrandMark({ size = 36, title = 'Big Shift Energy' }: BrandMarkProps) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={title}
    >
      <rect width="64" height="64" rx="16" fill="#12263A" />
      <path d="M12 40.5 24.5 22l8.2 12.4L41 18.5 52 40.5" stroke="#1FA7A0" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 46.5h28" stroke="#3DDC97" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="41" cy="18.5" r="3.4" fill="#3DDC97" />
    </svg>
  )
}
