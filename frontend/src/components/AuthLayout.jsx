import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import SiteFrame from './SiteFrame.jsx'

export default function AuthLayout({ children, showPreview = true }) {
  return (
    <SiteFrame className="auth-experience">
      <main className="auth-shell" id="main-content" tabIndex={-1} data-preview={showPreview}>
        <div className="auth-inner">{children}</div>
        {showPreview && (
          <aside className="auth-preview" aria-labelledby="auth-preview-title">
            <img src="/trace-poster.webp" alt="" width="800" height="640" loading="lazy" />
            <div className="auth-preview-copy">
              <h2 id="auth-preview-title">See a change all the way through.</h2>
              <p>Follow a sample requirement to the components and tests it affects.</p>
              <Link to="/demo">
                Explore the demo <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </aside>
        )}
      </main>
    </SiteFrame>
  )
}
