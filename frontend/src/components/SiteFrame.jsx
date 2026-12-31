import { Link } from 'react-router-dom'

import HomeHeader from './HomeHeader.jsx'
import { TenorBrand } from './TenorBrand.jsx'
import '../styles/site.css'

export default function SiteFrame({
  className = '',
  children,
  accountSignedIn = false,
  headerControl = undefined,
}) {
  return (
    <div className={['tenor-site', className].filter(Boolean).join(' ')}>
      <HomeHeader interior accountSignedIn={accountSignedIn} headerControl={headerControl} />
      {children}
      <footer className="tenor-site-footer">
        <TenorBrand className="home-brand" label="Tenor homepage" />
        <nav aria-label="Footer">
          <div className="site-footer-group">
            <p>Explore Tenor</p>
            <Link to="/product">Product</Link>
            <Link to="/demo">Interactive demo</Link>
          </div>
          <div className="site-footer-group">
            <p>Plan a project</p>
            <Link to="/ideas">Startup ideas</Link>
            <Link to="/funding">Funding</Link>
          </div>
          <div className="site-footer-group">
            <p>Account and data</p>
            <Link to="/privacy">Privacy policy</Link>
          </div>
        </nav>
      </footer>
    </div>
  )
}
