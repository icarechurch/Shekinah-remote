interface BrandLogoProps {
  compact?: boolean
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="brand">
      <span className="brand-mark">
        <span />
      </span>
      {!compact && (
        <span>
          Shekinah <b>REMOTE</b>
        </span>
      )}
    </div>
  )
}
