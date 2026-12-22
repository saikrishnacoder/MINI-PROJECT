import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { api } from '../api/client.js'
import useArchitecture from '../hooks/useArchitecture.js'
import { answerQuestion, suggestQuestions } from '../lib/copilot.js'

export default function CopilotPanel({ project, onClose }) {
  const projectId = project.id
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const inputRef = useRef(null)
  const endRef = useRef(null)

  const architectureData = useArchitecture({ latestOnly: true })
  const requirementsQuery = useQuery({
    queryKey: ['requirements', projectId],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}/requirements`, { signal }),
  })
  const clarificationsQuery = useQuery({
    queryKey: ['clarifications', projectId, null],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}/clarifications`, { signal }),
  })

  const activeQueries = [
    requirementsQuery,
    clarificationsQuery,
    architectureData.baselines,
    ...(architectureData.baseline
      ? [
          architectureData.revisions,
          ...(architectureData.latest ? [architectureData.revision] : []),
        ]
      : []),
  ]
  const isLoading = activeQueries.some((query) => query.isLoading)
  const failedQuery = activeQueries.find((query) => query.isError)

  const context = {
    project,
    requirements: Array.isArray(requirementsQuery.data) ? requirementsQuery.data : [],
    clarifications: Array.isArray(clarificationsQuery.data) ? clarificationsQuery.data : [],
    architecture: architectureData.revision.data?.model ?? null,
  }
  const suggestions = suggestQuestions(project, {
    clarifications: context.clarifications,
    architecture: context.architecture,
  })

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [messages])

  function ask(rawQuestion) {
    const question = rawQuestion.trim()
    if (!question) return
    const answer = answerQuestion(question, context)
    setMessages((current) => [
      ...current,
      { id: `q-${current.length}`, role: 'user', text: question },
      {
        id: `a-${current.length + 1}`,
        role: 'assistant',
        text: answer.text,
        sources: answer.sources,
      },
    ])
    setInput('')
    inputRef.current?.focus()
  }

  function retry() {
    for (const query of activeQueries) {
      if (query.isError) query.refetch()
    }
  }

  return (
    <aside className="copilot-drawer" aria-label="Copilot">
      <header className="copilot-head">
        <div className="copilot-heading">
          <h2 className="copilot-title">
            <Sparkles size={17} aria-hidden="true" />
            Copilot
          </h2>
          <p className="copilot-subtitle">{project.title}</p>
        </div>
        <button
          type="button"
          className="button button--quiet copilot-close"
          aria-label="Close Copilot"
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      <div className="copilot-messages">
        {isLoading && (
          <p className="copilot-status" role="status">
            Reading project context…
          </p>
        )}
        {failedQuery && (
          <div className="copilot-error" role="alert">
            <p>Some project context could not be loaded: {failedQuery.error.message}</p>
            <button type="button" className="button button--quiet" onClick={retry}>
              <RotateCcw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}
        {messages.length === 0 && (
          <div className="copilot-intro">
            <p>
              Ask about this project&apos;s requirements, clarifications, architecture or next step.
              Answers come from saved project data.
            </p>
            <div className="copilot-suggestions" role="group" aria-label="Suggested questions">
              {suggestions.map((question) => (
                <button
                  key={question}
                  type="button"
                  className="copilot-chip"
                  disabled={isLoading}
                  onClick={() => ask(question)}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}
        <ol className="copilot-thread" aria-live="polite" aria-label="Conversation">
          {messages.map((message) => (
            <li key={message.id} className={`copilot-message copilot-message--${message.role}`}>
              <p className="copilot-role">{message.role === 'user' ? 'You' : 'Copilot'}</p>
              <p className="copilot-text">{message.text}</p>
              {message.sources?.length > 0 && (
                <ul className="copilot-sources" aria-label="Sources">
                  {message.sources.map((source) => (
                    <li key={`${source.to}-${source.label}`}>
                      <Link to={source.to}>{source.label}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
        <div ref={endRef} />
      </div>

      <form
        className="copilot-form"
        onSubmit={(event) => {
          event.preventDefault()
          ask(input)
        }}
      >
        <label className="visually-hidden" htmlFor="copilot-question">
          Ask Copilot a question
        </label>
        <input
          ref={inputRef}
          id="copilot-question"
          className="field-control copilot-input"
          type="text"
          autoComplete="off"
          placeholder="Ask about this project…"
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <button
          type="submit"
          className="button button--primary copilot-submit"
          disabled={isLoading || !input.trim()}
        >
          <Send size={14} aria-hidden="true" />
          Ask
        </button>
      </form>
      <p className="copilot-note">
        Read-only: Copilot answers from saved project data and links to its sources.
      </p>
    </aside>
  )
}
