import PageState from './PageState.jsx'
import { TenorBrand } from './TenorBrand.jsx'

export default function ErrorScreen({ heading, title, message, error = undefined, children }) {
  return (
    <div className="page error-screen">
      <header className="page-header">
        <TenorBrand />
      </header>
      <main className="section-stack" id="main-content" tabIndex={-1}>
        <h1>{heading}</h1>
        <PageState title={title} message={message} error={error}>
          {children}
        </PageState>
      </main>
    </div>
  )
}
