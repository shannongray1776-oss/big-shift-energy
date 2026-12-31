interface BrandWordmarkProps {
  variant?: 'horizontal' | 'stacked'
  tone?: 'light' | 'dark'
  className?: string
  title?: string
}

const SRC = {
  horizontal: {
    light: '/brand/wordmark-horizontal.svg?v=c4',
    dark: '/brand/wordmark-horizontal-dark.svg?v=c4',
  },
  stacked: {
    light: '/brand/wordmark-stacked.svg?v=c4',
    dark: '/brand/wordmark-stacked-dark.svg?v=c4',
  },
} as const

export default function BrandWordmark({
  variant = 'horizontal',
  tone = 'light',
  className,
  title = 'Big Shift Energy',
}: BrandWordmarkProps) {
  return (
    <img
      className={`brand-wordmark brand-wordmark-${variant}${className ? ` ${className}` : ''}`}
      src={SRC[variant][tone]}
      alt={title}
    />
  )
}
