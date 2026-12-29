import { Compass } from 'lucide-react'

import PageState from './PageState.jsx'
import SiteFrame from './SiteFrame.jsx'

export default function ErrorScreen({ heading, title, message, error = undefined, children }) {
  return (
    <SiteFrame>
      <main className="page error-screen section-stack" id="main-content" tabIndex={-1}>
        <div className="error-screen-layout">
          <div className="error-screen-heading">
            <span className="detail-icon">
              <Compass size={26} aria-hidden="true" />
            </span>
            <h1>{heading}</h1>
          </div>
          <PageState title={title} message={message} error={error}>
            {children}
          </PageState>
        </div>
      </main>
    </SiteFrame>
  )
}
