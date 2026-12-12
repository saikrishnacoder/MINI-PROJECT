import { Link } from 'react-router-dom'

export function TenorBrand({ to = '/', label = 'Tenor home', className = '' }) {
  return (
    <Link className={`tenor-brand ${className}`} to={to} aria-label={label}>
      <span className="tenor-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Tenor
    </Link>
  )
}
