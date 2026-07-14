import type { ReactEventHandler } from 'react'

interface AssetImageProps {
  src: string
  alt: string
  className?: string
  onError?: ReactEventHandler<HTMLImageElement>
}

export function AssetImage({ src, alt, className, onError }: AssetImageProps) {
  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={(e) => {
        if (onError) {
          onError(e)
          return
        }
        e.currentTarget.style.opacity = '0.35'
      }}
    />
  )
}
