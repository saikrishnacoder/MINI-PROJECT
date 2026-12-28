import PageState from './PageState.jsx'
import SiteFrame from './SiteFrame.jsx'

export default function ErrorScreen({ heading, title, message, error = undefined, children }) {
  return (
    <SiteFrame>
      <main className="page error-screen section-stack" id="main-content" tabIndex={-1}>
        <h1>{heading}</h1>
        <PageState title={title} message={message} error={error}>
          {children}
        </PageState>
      </main>
    </SiteFrame>
  )
}
