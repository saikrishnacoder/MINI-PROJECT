import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'

import { api } from '../api/client.js'
import FormField from './FormField.jsx'

export default function ChangeDiscussion({ path }) {
  const [body, setBody] = useState('')
  const comments = useQuery({
    queryKey: ['change-comments', path],
    queryFn: ({ signal }) => api.get(path, { signal }),
    staleTime: 0,
  })
  const post = useMutation({
    mutationFn: () => api.post(path, { body: body.trim() }),
    onSuccess: () => {
      setBody('')
      return comments.refetch()
    },
  })

  return (
    <section className="panel stack" aria-label="Change comments">
      <h2>Comments</h2>
      {comments.isPending && <p role="status">Loading comments…</p>}
      {comments.isError && <p role="alert">{comments.error.message}</p>}
      {comments.data?.length === 0 && <p>No comments yet.</p>}
      <ul className="workspace-list">
        {comments.data?.map((comment) => (
          <li key={comment.id}>
            <strong>{comment.author}</strong> ·{' '}
            <time dateTime={comment.created_at}>
              {new Date(comment.created_at).toLocaleString()}
            </time>
            <p className="workspace-text">{comment.body}</p>
          </li>
        ))}
      </ul>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          if (body.trim() && !post.isPending) post.mutate()
        }}
      >
        <FormField id="change-discussion-body" label="Add a comment" error={post.error?.message}>
          <textarea
            className="field-control"
            rows={3}
            required
            maxLength={4000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </FormField>
        <div className="form-actions">
          <button className="button button--primary" type="submit" aria-disabled={post.isPending}>
            Post comment
          </button>
        </div>
        {post.isSuccess && <p role="status">Comment posted.</p>}
      </form>
    </section>
  )
}
