import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import IntegrationsPanel from './IntegrationsPanel.jsx'

describe('IntegrationsPanel', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('saves valid links and previews the generated URLs', async () => {
    const user = userEvent.setup()
    render(<IntegrationsPanel projectId="project-a" />)
    await user.type(screen.getByLabelText('GitHub repository'), 'acme/tenor')
    await user.type(screen.getByLabelText('Jira site'), 'team.atlassian.net')
    await user.type(screen.getByLabelText('Jira project key'), 'tenor')
    await user.click(screen.getByRole('button', { name: 'Save integration links' }))

    expect(screen.getByRole('status')).toHaveTextContent('saved')
    expect(screen.getByRole('link', { name: 'GitHub issues' })).toHaveAttribute(
      'href',
      'https://github.com/acme/tenor/issues?q=%22REQ-1%22',
    )
    expect(screen.getByRole('link', { name: 'Jira issues' })).toBeInTheDocument()
    expect(window.localStorage.getItem('tenor.integrations.project-a')).toContain('acme/tenor')
  })

  it('shows validation errors instead of saving invalid values', async () => {
    const user = userEvent.setup()
    render(<IntegrationsPanel projectId="project-b" />)
    await user.type(screen.getByLabelText('GitHub repository'), 'not-a-repo')
    await user.click(screen.getByRole('button', { name: 'Save integration links' }))

    expect(screen.getByText(/Use owner\/repo/)).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(window.localStorage.getItem('tenor.integrations.project-b')).toBeNull()
  })
})
