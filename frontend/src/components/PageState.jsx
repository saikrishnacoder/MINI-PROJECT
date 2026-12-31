import { CircleAlert, FolderOpen } from 'lucide-react'

export default function PageState({ title, message, error = false, children = undefined }) {
  const Icon = error ? CircleAlert : FolderOpen
  return (
    <div className="page-state">
      <span className="page-state-icon" data-error={error}>
        <Icon size={21} aria-hidden="true" />
      </span>
      <div role={error ? 'alert' : undefined}>
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
      {children}
    </div>
  )
}
