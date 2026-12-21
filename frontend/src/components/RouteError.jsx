import ErrorScreen from './ErrorScreen.jsx'

export default function RouteError() {
  return (
    <ErrorScreen
      heading="This view could not be loaded"
      title="Something interrupted this page"
      message="Reload to try again. Unsaved edits on this page may be lost."
      error
    >
      <div className="form-actions">
        <button
          type="button"
          className="button button--primary"
          onClick={() => window.location.reload()}
        >
          Reload page
        </button>
        <a className="button" href="/projects">
          My projects
        </a>
      </div>
    </ErrorScreen>
  )
}
