import { Link } from 'react-router-dom'

import HomeHeader from './HomeHeader.jsx'
import { TenorBrand } from './TenorBrand.jsx'
import '../styles/site.css'

export default function SiteFrame({ className = '', children, accountSignedIn = false }) {
  return (
    <div className={['tenor-site', className].filter(Boolean).join(' ')}>
      <HomeHeader interior accountSignedIn={accountSignedIn} />
      {children}
      <footer className="tenor-site-footer">
        <TenorBrand className="home-brand" label="Tenor homepage" />
        <nav aria-label="Footer">
          <Link to="/product">Product</Link>
          <Link to="/demo">Interactive demo</Link>
          <Link to="/ideas">Startup ideas</Link>
          <Link to="/funding">Funding</Link>
          <Link to="/privacy">Privacy policy</Link>
        </nav>
      </footer>
    </div>
  )
}
