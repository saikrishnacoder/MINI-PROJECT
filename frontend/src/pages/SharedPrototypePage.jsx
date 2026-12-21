import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'

import { api } from '../api/client.js'
import PageHeader from '../components/PageHeader.jsx'
import { PrototypeIssueForm } from '../components/PrototypeIssues.jsx'
import PrototypePlayer from '../components/PrototypePlayer.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import '../styles/prototype.css'

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const guest = { auth: false }

function SharedFlow({ token }) {
  const feedbackPanel = useRef(null)
  const [screen, setScreen] = useState(null)
  const [sent, setSent] = useState('')
  const preview = useQuery({
    queryKey: ['shared-prototype', token],
    queryFn: () => api.post('/prototype-preview/open', { token }, guest),
    retry: false,
  })
  const feedback = useMutation({
    /** @param {Pick<ApiModels['ReportPrototypeIssue'], 'title'|'description'>} details */
    mutationFn: (details) =>
      api.post('/prototype-preview/feedback', { ...details, token, screen_id: screen.id }, guest),
    onSuccess: () => {
      setSent(screen.title)
      setScreen(null)
    },
  })
  useEffect(() => {
    if (screen) feedbackPanel.current?.focus()
  }, [screen])

  if (preview.isPending) return <p role="status">Opening shared prototype…</p>
  if (preview.isError) {
    return (
      <p role="alert">
        {preview.error.message}{' '}
        {preview.error.status !== 404 && (
          <button type="button" className="button" onClick={() => preview.refetch()}>
            Retry
          </button>
        )}
      </p>
    )
  }

  return (
    <>
      {sent && (
        <p className="inline-message" role="status">
          Feedback sent for {sent}.
        </p>
      )}
      {screen && (
        <div ref={feedbackPanel} tabIndex={-1}>
          <PrototypeIssueForm
            key={screen.id}
            guest
            screen={screen}
            savingIssue={feedback.isPending}
            error={feedback.error?.message}
            onSubmit={feedback.mutate}
            onCancel={() => setScreen(null)}
          />
        </div>
      )}
      <PrototypePlayer
        model={preview.data}
        showCoverage={false}
        onFlagIssue={
          screen
            ? undefined
            : (selected) => {
                feedback.reset()
                setSent('')
                setScreen(selected)
              }
        }
      />
    </>
  )
}

export default function SharedPrototypePage() {
  const token = useLocation().hash.slice(1)
  return (
    <div className="shared-prototype-page">
      <main id="main-content" className="section-stack" tabIndex={-1}>
        <TenorBrand to="/product" />
        <PageHeader
          title="Shared prototype"
          description="Try the flow and leave feedback on the screen you’re testing."
        />
        {uuid.test(token) ? (
          <SharedFlow key={token} token={token} />
        ) : (
          <p role="alert">Open a complete prototype link from the project team.</p>
        )}
      </main>
    </div>
  )
}
