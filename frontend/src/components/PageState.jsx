export default function PageState({ title, message, error = false, children }) {
  return (
    <div className="page-state">
      <div role={error ? 'alert' : undefined}>
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
      {children}
    </div>
  )
}
