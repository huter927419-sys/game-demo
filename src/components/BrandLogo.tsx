interface BrandLogoProps {
  size?: 'hero' | 'panel' | 'nav'
  withTitle?: boolean
  tagline?: string | null
  className?: string
}

const SIZES = {
  hero: 'brand-logo--hero',
  panel: 'brand-logo--panel',
  nav: 'brand-logo--nav',
} as const

export function BrandLogo({
  size = 'panel',
  withTitle = false,
  tagline = null,
  className = '',
}: BrandLogoProps) {
  const TitleTag = size === 'hero' ? 'h1' : 'p'

  return (
    <div className={`brand-logo ${SIZES[size]}${className ? ` ${className}` : ''}`}>
      <img
        className="brand-logo__mark"
        src="/assets/brand/logo-immortal-mark.png?v=alpha1"
        alt={withTitle ? '' : '仙兵仙将'}
        width={512}
        height={512}
        decoding="async"
      />
      {withTitle ? (
        <div className="brand-logo__text">
          <TitleTag className="brand-logo__title">仙兵仙将</TitleTag>
          {tagline ? <p className="brand-logo__tagline">{tagline}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
