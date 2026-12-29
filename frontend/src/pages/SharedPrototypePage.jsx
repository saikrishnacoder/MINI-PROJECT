import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Play, MessageSquare } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { api } from '../api/client.js'
import PageHeader from '../components/PageHeader.jsx'
import PageState from '../components/PageState.jsx'
import { PrototypeIssueForm } from '../components/PrototypeIssues.jsx'
import PrototypePlayer from '../components/PrototypePlayer.jsx'
import SiteFrame from '../components/SiteFrame.jsx'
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

  if (preview.isPending) {
    return (
      <div role="status">
        <PageState
          title="Opening shared prototype…"
          message="Loading the screens shared by the project team."
        />
      </div>
    )
  }
  if (preview.isError) {
    return (
      <PageState title="Prototype unavailable" message={preview.error.message} error>
        {preview.error.status !== 404 && (
          <button type="button" className="button" onClick={() => preview.refetch()}>
            Retry
          </button>
        )}
      </PageState>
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
    <SiteFrame>
      <main id="main-content" className="section-stack shared-prototype-page" tabIndex={-1}>
        <div className="shared-prototype-header">
          <PageHeader
            title="Shared prototype"
            description="Try the flow and leave feedback on the screen you’re testing."
          />
          <ul
            className="detail-dark-panel shared-prototype-guide"
            aria-label="How to review"
            role="list"
          >
            <li>
              <Play size={18} aria-hidden="true" /> Follow the actions on each screen
            </li>
            <li>
              <MessageSquare size={18} aria-hidden="true" /> Report feedback from the screen it
              affects
            </li>
          </ul>
        </div>
        {uuid.test(token) ? (
          <SharedFlow key={token} token={token} />
        ) : (
          <PageState
            title="A full prototype link is required"
            message="Open a complete prototype link from the project team."
            error
          >
            <Link className="button" to="/demo">
              Try the public demo
            </Link>
          </PageState>
        )}
      </main>
    </SiteFrame>
  )
}
