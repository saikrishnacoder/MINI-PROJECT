import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'

import App from './App.jsx'
import { clearSession, saveSession } from './api/client.js'
import { readProjectDraft, saveProjectDraft } from './lib/projectStart.js'
import { ideaDraft, startupIdeas } from './lib/startupIdeas.js'

/**
 * @param {string[]} initialEntries
 */
function renderApp(initialEntries) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function stubDesignFetch(fetchDesign) {
  vi.stubGlobal('fetch', (url, options) =>
    url.endsWith('/analytics/events')
      ? Promise.resolve(new Response(null, { status: 204 }))
      : fetchDesign(url, options),
  )
}

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    saveProjectDraft(null)
    clearSession()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('restores the entire saved brief when a replacement template is cleared', async () => {
    const draft = {
      title: 'Original scope',
      brief: 'Retain this existing brief.',
      trial: { users: 'Staff' },
      manualRequirements: true,
    }
    saveProjectDraft(draft)
    const user = userEvent.setup()
    renderApp(['/start?idea=food-rescue'])
    await screen.findByRole('button', { name: 'Keep current brief' })
    await user.selectOptions(screen.getByRole('combobox', { name: /Start from an idea/ }), '')
    expect(await screen.findByDisplayValue(draft.title)).toBeVisible()
    expect(readProjectDraft()).toEqual(draft)
    expect(JSON.parse(sessionStorage.getItem('tenor.project-start.v1'))).toEqual(draft)
  })

  it('creates a manual project with its requirement drafts', async () => {
    const brief = 'Members need to reserve recording rooms from their phones.'
    const project = {
      id: 'recording-rooms',
      title: 'Recording rooms',
      role: 'owner',
      description: brief,
    }
    const fetchApi = vi.fn(async (url, options) => {
      if (url.endsWith('/auth/session')) return Response.json({ email: 'planner@example.com' })
      if (url.endsWith('/projects') && options.method === 'POST') {
        expect(JSON.parse(options.body)).toEqual({
          title: project.title,
          description: brief,
          initial_requirements: [
            {
              text: 'Members must reserve recording rooms from their phones.',
              type: 'functional',
              priority: 'medium',
              provenance: 'human',
              source: 'Manual requirement tree · Core workflow',
            },
            {
              text: 'Only staff can change the room schedule.',
              type: 'functional',
              priority: 'medium',
              provenance: 'human',
              source: 'Manual requirement tree · Group 2',
            },
          ],
        })
        return Response.json(project, { status: 201 })
      }
      if (url.endsWith('/projects/recording-rooms')) return Response.json(project)
      if (url.includes('/projects/recording-rooms/requirements/page?')) {
        return Response.json({
          items: [],
          next_cursor: null,
          active_count: 0,
          pending_count: 0,
          next_pending_ids: [],
        })
      }
      throw new Error(`Unexpected request to ${url}`)
    })
    stubDesignFetch(fetchApi)
    saveProjectDraft({ title: 'Recording rooms', brief })
    saveSession('planner@example.com')
    renderApp(['/start'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Write requirements manually' }))
    expect(
      await screen.findByRole('heading', { name: 'Write requirements manually' }),
    ).toBeVisible()
    expect(
      within(screen.getByRole('region', { name: 'Your brief' })).getByText(brief),
    ).toBeVisible()
    await user.type(
      screen.getByRole('textbox', { name: 'Requirement 1 in group 1' }),
      'Members must reserve recording rooms from their phones.',
    )
    await user.click(screen.getByRole('button', { name: 'Add group' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Requirement 1 in group 2' }),
      'Only staff can change the room schedule.',
    )
    await user.click(
      await screen.findByRole('button', { name: 'Create project and open requirements' }),
    )
    await user.click(await screen.findByRole('button', { name: 'New requirement' }))
    expect(screen.getByRole('heading', { name: 'New requirement' })).toBeVisible()
    expect(fetchApi.mock.calls.some(([url]) => url.endsWith('/trial/design'))).toBe(false)
  })

  it('keeps the invitation through an account switch and sends it on acceptance', async () => {
    const code = 'a'.repeat(43)
    const accept = vi.fn()
    saveSession('other@example.com')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, options) => {
        if (url.endsWith('/auth/session') && options.method === 'DELETE')
          return new Response(null, { status: 204 })
        if (url.endsWith('/auth/session') && options.method === 'POST')
          return Response.json({ email: 'invitee@example.com' })
        if (url.endsWith('/invitations/accept')) {
          accept(JSON.parse(options.body))
          return Response.json({ detail: 'Invitation already accepted.' }, { status: 409 })
        }
        throw new Error(`Unexpected request to ${url}`)
      }),
    )
    renderApp([`/join#${code}`])
    const user = userEvent.setup()
    expect(await screen.findByText('other@example.com')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Switch account' }))
    await user.type(await screen.findByLabelText('Email'), 'invitee@example.com')
    await user.type(screen.getByLabelText('Password'), 'test-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('invitee@example.com')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Accept project invitation' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invitation already accepted.')
    expect(accept).toHaveBeenCalledWith({ code })
  })

  it('returns from a shared prototype to the role picker', async () => {
    const user = userEvent.setup()
    renderApp(['/shared-prototype'])
    const home = await screen.findByRole('link', { name: 'Tenor home' })
    expect(home).toHaveAttribute('href', '/')
    await user.click(home)
    expect(await screen.findByRole('heading', { name: 'Choose your role.' })).toBeVisible()
  })

  it.each([
    ['Founder', 'founder', 'Project summary', 'What needs a decision'],
    ['Requirements Analyst', 'analyst', 'Requirements review', 'Find requirements'],
    ['IT / Developer', 'developer', 'Engineering workspace', 'Work items'],
    ['Client / Approver', 'approver', 'Change approval', 'Compare the change'],
  ])('opens the %s workspace from startup and on refresh', async (label, id, heading, section) => {
    localStorage.setItem('tenor.view-role.v1', 'developer')
    const user = userEvent.setup()
    const app = renderApp(['/'])
    expect(screen.getByRole('heading', { name: 'Choose your role.' })).toBeVisible()
    const card = screen.getByRole('link', { name: new RegExp(`^${label} `) })
    expect(card).toHaveAttribute('href', `/demo/${id}`)
    await user.click(card)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeVisible()
    expect(screen.getByRole('heading', { name: section })).toBeVisible()
    expect(localStorage.getItem('tenor.view-role.v1')).toBe(id)
    app.unmount()
    renderApp([`/demo/${id}`])
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeVisible()
  })

  it('carries the sample decision between role views and the full walkthrough', async () => {
    const user = userEvent.setup()
    renderApp(['/demo/founder'])
    await user.click(await screen.findByRole('button', { name: 'Review the change' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Comments for the team' }),
      'Ready for pilot',
    )
    await user.click(screen.getByRole('button', { name: 'Approve', exact: true }))
    await user.click(screen.getByRole('button', { name: 'View as Approver' }))
    await user.click(screen.getByRole('option', { name: /^Founder/ }))
    expect(await screen.findByText('Ready for pilot')).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'Explore the full walkthrough' }))
    expect(await screen.findByRole('heading', { name: 'Sample change approved' })).toBeVisible()
  })

  it('shows the sign-in page at /login', async () => {
    renderApp(['/login'])

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/register')
    expect(document.title).toBe('Sign in | Tenor')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    )
  })

  it('offers keyboard access to the main content and recovery from missing routes', async () => {
    const user = userEvent.setup()
    vi.stubEnv('VITE_SITE_URL', 'https://tenor.example')
    renderApp(['/missing'])

    await user.tab()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Tenor home' }),
    ).toHaveAttribute('href', '/')
    await user.click(screen.getByRole('link', { name: 'Go home' }))
    expect(document.title).toBe('Software Requirements & Change Impact | Tenor')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://tenor.example/',
    )
  })

  it('sets the canonical URL on the brief form and clears it on a private page', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://tenor.example')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ detail: 'Gemini is busy.' }, { status: 429 })),
    )
    const user = userEvent.setup()
    renderApp(['/start?ref=example'])
    const canonical = () => document.querySelector('link[rel="canonical"]')
    expect(canonical()).toHaveAttribute('href', 'https://tenor.example/start')

    await user.type(screen.getByLabelText('Project name'), 'Project')
    await user.click(screen.getByLabelText('Project brief'))
    await user.paste('Members need to book available recording rooms.')
    await user.click(screen.getByRole('button', { name: /draft my design/i }))
    await user.click(await screen.findByRole('button', { name: 'Write requirements manually' }))
    expect(
      await screen.findByRole('heading', { name: 'Write requirements manually' }),
    ).toBeVisible()
    expect(canonical()).toBeNull()
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    )
  })

  it('redirects a signed-out visitor from /projects to /login', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    renderApp(['/projects'])

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('brands the session error screen and offers a retry after a server failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 500 }))
        .mockResolvedValueOnce(new Response(null, { status: 401 })),
    )
    const user = userEvent.setup()
    renderApp(['/projects'])

    expect(await screen.findByRole('heading', { name: 'Workspace unavailable' })).toBeVisible()
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Tenor home' }),
    ).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong on our side. Try again in a moment.',
    )
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()
  })

  it('redirects an empty trial to project setup', async () => {
    renderApp(['/trial'])
    expect(await screen.findByRole('heading', { name: 'Start with a clear brief.' })).toBeVisible()
  })

  it('counts brief characters and validates fields after they are touched', async () => {
    const user = userEvent.setup()
    renderApp(['/start'])
    const name = screen.getByLabelText('Project name')
    const brief = screen.getByLabelText('Project brief')
    expect(name).toHaveAccessibleDescription(/0 of 80 characters/)
    expect(brief).toHaveAccessibleDescription(/0 of 5,000 characters/)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.type(name, ' 🌱A ')
    expect(name).toHaveAccessibleDescription(/2 of 80 characters/)
    await user.tab()
    expect(name).toBeInvalid()
    expect(name).toHaveAccessibleDescription(/Enter at least 3 characters/)
    expect(brief).toHaveFocus()

    await user.clear(name)
    await user.type(name, '🌱AB')
    expect(name).toHaveAccessibleDescription(/3 of 80 characters/)
    expect(name).not.toBeInvalid()
    expect(name).toHaveFocus()
  })

  it('rehearses the shorter hold and traces affected tests in the optional map', async () => {
    const user = userEvent.setup()
    renderApp(['/demo'])
    const rehearsal = within(
      await screen.findByRole('region', { name: 'Change the waitlist hold' }),
    )
    const approved = rehearsal.getByRole('radio', { name: /30 minutes/ })
    const proposed = rehearsal.getByRole('radio', { name: /15 minutes/ })
    const impact = within(screen.getByRole('region', { name: 'Change impact' }))
    expect(approved).toBeChecked()
    expect(rehearsal.getByRole('status')).toHaveTextContent('Choose 15 minutes to see the impact.')
    expect(impact.queryByText('Release expired offer')).not.toBeInTheDocument()
    expect(screen.queryByRole('tabpanel', { name: 'Waitlist' })).not.toBeInTheDocument()

    await user.click(proposed)
    expect(proposed).toBeChecked()
    await waitFor(() =>
      expect(rehearsal.getByRole('status')).toHaveTextContent('Review 3 components and 2 tests.'),
    )
    const clock = impact.getByRole('slider', { name: 'Time since the offer' })
    expect(clock).toHaveAttribute('aria-valuetext', expect.stringMatching(/^14:59.*still hold/))
    await user.click(impact.getByRole('button', { name: '15:00 · At expiry' }))
    expect(clock).toHaveAttribute(
      'aria-valuetext',
      expect.stringMatching(/^15:00.*releases the slot/),
    )
    await user.click(impact.getByText('Review release expired offer checks'))
    expect(impact.getByText('At 14:59')).toBeVisible()
    expect(impact.getByText('At 15:00')).toBeVisible()

    await user.click(screen.getByText('Explore the dependency map'))
    const panel = within(await screen.findByRole('tabpanel', { name: 'Waitlist' }))
    const expiry = panel.getByRole('button', { name: 'Release expired offer' })
    await user.click(expiry)
    expect(expiry).toHaveAttribute('aria-expanded', 'true')
    expect(panel.getByText('At 15:00')).toBeVisible()
    expect(panel.getByRole('button', { name: 'Confirm an offered slot' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(panel.getByRole('button', { name: 'Replay ripple' }))
    expect(expiry).toHaveAttribute('aria-expanded', 'false')

    await user.click(approved)
    expect(impact.queryByRole('slider')).not.toBeInTheDocument()
    expect(panel.getByText(/customers have 30 minutes to confirm/i)).toBeVisible()
    expect(panel.queryByRole('button', { name: 'Release expired offer' })).not.toBeInTheDocument()

    await user.click(impact.getByRole('button', { name: 'Preview the 15-minute change' }))
    expect(impact.getByRole('button', { name: 'Approve sample change' })).toHaveFocus()
  })

  it('keeps the rehearsal visible and collapses the example records on phones', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query === '(width < 600px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    const app = renderApp(['/demo'])
    await user.click(await screen.findByText('Explore the dependency map'))
    expect(await screen.findByRole('button', { name: 'List view', pressed: true })).toBeVisible()
    await user.click(screen.getByRole('radio', { name: /15 minutes/ }))
    expect(screen.getByText('Tests to review')).toBeVisible()

    const disclosure = screen.getByText('Sample requirements and baseline')
    expect(disclosure.closest('details')).not.toHaveAttribute('open')
    await user.click(disclosure)
    expect(screen.getByRole('region', { name: 'Baseline' })).toBeVisible()

    app.unmount()
    renderApp(['/demo#baseline'])
    expect(await screen.findByRole('region', { name: 'Baseline' })).toBeVisible()
  })

  it('opens the sample from home and preserves the visitor’s brief', async () => {
    const user = userEvent.setup()
    const fetchApi = vi.fn()
    stubDesignFetch(fetchApi)
    saveProjectDraft({ title: 'Existing project', brief: 'A brief already in progress.' })
    renderApp(['/welcome'])

    await user.click(screen.getByRole('radio', { name: /15 minutes/ }))
    await user.click(screen.getByRole('link', { name: 'Review and approve the sample change' }))
    expect(await screen.findByRole('radio', { name: /15 minutes/ })).toBeChecked()
    expect(screen.getByRole('region', { name: 'Change the waitlist hold' })).toBeVisible()
    await user.click(screen.getByText('Sample requirements and baseline'))
    const requirements = screen.getByRole('region', { name: 'Requirements' })
    expect(requirements).toHaveTextContent('REQ-001 · v1')
    expect(requirements).toHaveTextContent('REQ-002 · v1')
    expect(requirements).toHaveTextContent('REQ-003 · v1')
    expect(screen.getByRole('region', { name: 'Baseline' })).toHaveTextContent('Sealed')
    const impact = within(screen.getByRole('region', { name: 'Change impact' }))
    expect(impact.getByText(/30 minutes/)).toBeVisible()
    expect(impact.getByText(/15 minutes to confirm/)).toBeVisible()
    expect(impact.getByText('Waitlist service')).toBeVisible()
    expect(impact.getByText('Release expired offer')).toBeVisible()
    expect(impact.getByText('Booking portal')).toBeVisible()
    expect(impact.getByText('Offer store')).toBeVisible()
    expect(impact.getByText('Confirm only once')).toBeVisible()
    await user.click(impact.getByRole('button', { name: 'Send back for review' }))
    expect(impact.getByRole('heading', { name: 'Sample change returned for review' })).toHaveFocus()
    expect(impact.getByText(/BL-01 remains approved/)).toBeVisible()
    await user.click(impact.getByRole('button', { name: 'Reset sample decision' }))
    expect(impact.getByRole('button', { name: 'Approve sample change' })).toHaveFocus()
    await user.click(impact.getByRole('button', { name: 'Approve sample change' }))
    expect(impact.getByText(/Sample change approved/)).toHaveFocus()
    expect(impact.getByText(/BL-02 seals REQ-003 v2/)).toBeVisible()
    expect(impact.getByRole('link', { name: 'Start your project brief' })).toHaveAttribute(
      'href',
      '/start',
    )

    await user.click(screen.getByRole('link', { name: 'Try the waitlist workflow' }))
    await user.click(await screen.findByRole('button', { name: 'Clickable workflow' }))
    await user.type(screen.getByLabelText('Request details'), 'Tuesday afternoon')
    await user.click(screen.getByRole('button', { name: 'Submit request' }))
    expect(screen.getByRole('status')).toHaveTextContent('Request saved')
    await user.click(screen.getByRole('link', { name: 'Write your own brief' }))
    expect(await screen.findByLabelText('Project name')).toHaveValue('Existing project')
    expect(fetchApi).not.toHaveBeenCalled()
  })

  it.each([
    [2, 39],
    [81, 5001],
  ])(
    'rejects a %i-character name and %i-character brief after trimming',
    async (nameLength, briefLength) => {
      const user = userEvent.setup()
      const fetchApi = vi.fn()
      stubDesignFetch(fetchApi)
      renderApp(['/start'])
      const name = screen.getByLabelText('Project name')
      const brief = screen.getByLabelText('Project brief')
      const titleText = `  ${'a'.repeat(nameLength)}  `
      const briefText = `  ${'b'.repeat(briefLength)}  `
      fireEvent.change(name, { target: { value: titleText } })
      fireEvent.change(brief, { target: { value: briefText } })
      await user.click(screen.getByRole('button', { name: 'Draft my design' }))
      expect(screen.getAllByRole('alert')).toHaveLength(2)
      expect(name).toBeInvalid()
      expect(brief).toBeInvalid()
      expect(name).toHaveValue(titleText)
      expect(brief).toHaveValue(briefText)
      expect(fetchApi).not.toHaveBeenCalled()
    },
  )

  it.each([
    [3, 40],
    [80, 5000],
  ])(
    'accepts a %i-character name and %i-character brief and rejects a malformed result',
    async (nameLength, briefLength) => {
      const user = userEvent.setup()
      const fetchApi = vi.fn().mockResolvedValue(Response.json({}))
      stubDesignFetch(fetchApi)
      const title = 'a'.repeat(nameLength)
      const brief = 'b'.repeat(briefLength)
      saveProjectDraft({ title: ` ${title} `, brief: ` ${brief} ` })
      renderApp(['/start'])
      await user.click(screen.getByRole('button', { name: 'Draft my design' }))
      expect(await screen.findByRole('alert')).toBeVisible()
      expect(fetchApi).toHaveBeenCalledTimes(1)
      expect(JSON.parse(fetchApi.mock.calls[0][1].body)).toEqual({ title, brief })
      expect(screen.getByLabelText('Project name')).toHaveValue(` ${title} `)
      expect(screen.getByLabelText('Project brief')).toHaveValue(` ${brief} `)
      expect(screen.getByRole('button', { name: 'Draft my design' })).toBeEnabled()
    },
  )

  it('submits once on double click and preserves the draft across rate limiting and retry', async () => {
    const user = userEvent.setup()
    let finish
    const pending = new Promise((resolve) => {
      finish = resolve
    })
    const fetchApi = vi
      .fn()
      .mockReturnValueOnce(pending)
      .mockRejectedValueOnce(new TypeError('offline'))
    stubDesignFetch(fetchApi)
    renderApp(['/start'])
    const title = 'Recording rooms'
    const brief = 'Members need to reserve recording rooms quickly.'
    const nameField = screen.getByLabelText('Project name')
    const briefField = screen.getByLabelText('Project brief')
    const submit = screen.getByRole('button', { name: 'Draft my design' })
    const stepper = screen.getByRole('list', { name: 'Project workflow' })
    const [write, draft, save] = within(stepper).getAllByRole('listitem')
    expect(write).toHaveAttribute('aria-current', 'step')
    expect(write).toHaveTextContent('Empty')
    expect(save).toHaveTextContent('Waiting')
    await user.type(nameField, title)
    expect(write).toHaveTextContent('In progress')
    await user.click(briefField)
    await user.paste(brief)
    await user.dblClick(submit)
    expect(submit).toBeDisabled()
    expect(fetchApi).toHaveBeenCalledTimes(1)
    expect(draft).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('status')).toHaveTextContent('Gemini is drafting your design')

    finish(Response.json({ detail: 'Too many requests. Try again in a minute.' }, { status: 429 }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many requests/i)
    expect(draft).toHaveTextContent('Needs retry')
    expect(screen.getByRole('button', { name: 'Write requirements manually' })).toBeEnabled()
    expect(submit).toBeEnabled()
    expect(nameField).toHaveValue(title)
    expect(briefField).toHaveValue(brief)
    await user.click(submit)
    await waitFor(() =>
      expect(screen.getByRole('alert')).not.toHaveTextContent(/too many requests/i),
    )
    expect(fetchApi).toHaveBeenCalledTimes(2)
    expect(submit).toBeEnabled()
    expect(nameField).toHaveValue(title)
    expect(briefField).toHaveValue(brief)
    expect(JSON.parse(window.sessionStorage.getItem('tenor.project-start.v1'))).toMatchObject({
      title,
      brief,
    })
  })

  it('tries a brief-derived workflow before authentication and saves the design and brief', async () => {
    const user = userEvent.setup()
    const brief = 'Members need to reserve recording rooms quickly. Staff must approve requests.'
    const scopeNote = 'A member can confirm an available slot in one minute.'
    const reviewed = `${brief}\n\nSuccess check\n${scopeNote}`
    const source = 'Staff must approve requests.'
    const check = 'A request without staff approval remains pending.'
    const answer = 'Only staff in the recording-room team review these requests.'
    let savedProject
    let attempts = 0
    const fetchApi = vi.fn(async (url, options) => {
      if (url.endsWith('/analytics/events')) return new Response(null, { status: 204 })
      if (url.endsWith('/trial/design')) {
        expect(options.credentials).toBe('omit')
        expect(JSON.parse(options.body)).toEqual({ title: 'Recording rooms', brief })
        return Response.json({
          version: 1,
          goal: 'Let members request recording rooms for staff approval.',
          users: ['Members', 'Staff'],
          success_check: 'Staff can decide on a reservation request.',
          review: {
            assumptions: [{ statement: 'Use a shared staff queue.', source }],
            open_questions: [{ question: 'Which staff can approve?', source }],
            constraints: [{ source, acceptance_check: null }],
          },
          workflow: [
            {
              actor: 'Members',
              action: 'request a recording room',
              source: 'Members need to reserve recording rooms quickly.',
              kind: 'booking',
              component: 'Recording room availability',
              record: 'Room reservation',
              rule: 'Check availability before accepting a request.',
              acceptance_check: 'A request reaches the staff queue.',
            },
            {
              actor: 'Staff',
              action: 'approve a reservation request',
              source: 'Staff must approve requests.',
              kind: 'approval',
              component: 'Review queue',
              record: 'Review decision',
              rule: 'Record the staff decision.',
              acceptance_check: 'The approved request shows as confirmed.',
            },
          ],
        })
      }
      if (url.endsWith('/auth/register')) return Response.json({}, { status: 201 })
      if (url.endsWith('/auth/session') && options.method === 'POST') {
        return Response.json({ email: 'planner@example.com' })
      }
      if (url.endsWith('/projects') && options.method === 'POST') {
        const payload = JSON.parse(options.body)
        expect(payload).toMatchObject({
          title: 'Recording rooms',
          description: reviewed,
          trial_design: {
            success_check: scopeNote,
            review: {
              assumptions: [{ decision: 'deferred' }],
              open_questions: [{ answer, deferred: false }],
              constraints: [{ source, acceptance_check: check }],
            },
            workflow: [
              {
                actor: 'Members',
                kind: 'booking',
                component: 'Room scheduler',
                acceptance_check: 'A free room can be requested.',
              },
              { actor: 'Staff', kind: 'approval' },
            ],
          },
        })
        attempts += 1
        if (attempts === 1) return Response.json({ detail: 'Please retry.' }, { status: 503 })
        savedProject = {
          id: 'recording-rooms',
          title: 'Recording rooms',
          description: reviewed,
          status: 'active',
          role: 'owner',
          ai_enabled: true,
          budget_limit: null,
          deadline: null,
          trial_design: payload.trial_design,
        }
        return Response.json(savedProject, { status: 201 })
      }
      if (url.endsWith('/projects/recording-rooms')) return Response.json(savedProject)
      if (url.endsWith('/requirements/from-trial')) return Response.json({ created_count: 2 })
      if (
        new URL(url, 'http://localhost').pathname.endsWith(
          '/projects/recording-rooms/requirements/page',
        )
      ) {
        return Response.json({
          items: [],
          next_cursor: null,
          active_count: 0,
          pending_count: 0,
          next_pending_ids: [],
        })
      }
      if (url.endsWith('/projects/recording-rooms/suggestions')) return Response.json([])
      if (url.endsWith('/projects/recording-rooms/intake')) {
        expect(JSON.parse(options.body)).toEqual({ text: reviewed })
        return Response.json({ suggestions: [] })
      }
      throw new Error(`Unexpected request to ${url}`)
    })
    vi.stubGlobal('fetch', fetchApi)
    renderApp(['/start'])

    await screen.findByRole('heading', { name: 'Start with a clear brief.' })
    expect(screen.queryByRole('link', { name: /sign in/i })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Project name'), 'Recording rooms')
    await user.click(screen.getByLabelText('Project brief'))
    await user.paste(brief)
    await user.click(screen.getByRole('button', { name: 'Draft my design' }))
    expect(await screen.findByRole('heading', { name: 'Review your brief' })).toBeVisible()
    expect(
      screen.getByRole('list', { name: 'Project workflow' }).querySelector('[aria-current="step"]'),
    ).toHaveTextContent('Sign in to save')
    expect(screen.getByText('This design started with Gemini.')).toBeVisible()
    expect(screen.getByText(/clarify what “quickly”/i)).toBeVisible()
    expect(screen.getByRole('region', { name: 'Scope review' })).toHaveTextContent(
      'Acceptance check needed',
    )
    await user.selectOptions(screen.getByLabelText('Decision for assumption 1'), 'deferred')
    await user.click(screen.getByLabelText('Defer question 1'))
    fireEvent.change(screen.getByLabelText(/Answer question 1/), { target: { value: answer } })
    fireEvent.change(screen.getByLabelText(/Acceptance check for constraint 1/), {
      target: { value: check },
    })
    await user.click(screen.getByLabelText(/How will you know it works/))
    await user.paste(scopeNote)
    expect(screen.getByRole('region', { name: 'System overview' })).toHaveTextContent(
      'Staff can decide on a reservation request.',
    )
    await user.click(screen.getByRole('button', { name: 'Technical overview' }))
    expect(screen.getByRole('heading', { name: 'Recording room availability' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Review queue' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Edit design and workflow' }))
    const success = screen.getByLabelText(/^Project success check/)
    await user.clear(success)
    await user.click(success)
    await user.paste(scopeNote)
    const edit = within(screen.getByRole('group', { name: 'Workflow step 1' }))
    await user.clear(edit.getByLabelText('Component name'))
    await user.type(edit.getByLabelText('Component name'), 'Room scheduler')
    const acceptance = edit.getByLabelText(/Acceptance check/)
    await user.clear(acceptance)
    await user.click(acceptance)
    await user.paste('A free room can be requested.')
    await user.click(screen.getByRole('button', { name: 'Apply design edits' }))
    await user.click(screen.getByRole('button', { name: 'Technical overview' }))
    expect(screen.getByRole('heading', { name: 'Room scheduler' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Clickable workflow' }))
    await user.type(screen.getByLabelText('Requested slot'), 'Tuesday at 10:00')
    await user.click(screen.getByRole('button', { name: 'Request reservation' }))
    await user.click(screen.getByRole('button', { name: 'Next step' }))
    await user.selectOptions(screen.getByLabelText('Review decision'), 'Request changes')
    await user.click(screen.getByRole('button', { name: 'Record decision' }))
    expect(screen.getByRole('status')).toHaveTextContent('Workflow paused')
    await user.click(screen.getByRole('button', { name: 'Try a different outcome' }))
    await user.selectOptions(screen.getByLabelText('Review decision'), 'Approve')
    await user.click(screen.getByRole('button', { name: 'Record decision' }))
    expect(screen.getByRole('status')).toHaveTextContent('Review recorded')
    expect(
      fetchApi.mock.calls.map(([url]) => url).filter((url) => !url.endsWith('/analytics/events')),
    ).toEqual(['/api/v1/trial/design'])
    await user.click(screen.getByRole('button', { name: 'Sign in to save project' }))
    await user.click(await screen.findByRole('link', { name: 'Create one' }))
    await user.type(await screen.findByLabelText('Email'), 'planner@example.com')
    await user.type(screen.getByLabelText(/^Password$/), 'test-password')
    await user.type(screen.getByLabelText('Confirm password'), 'test-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByLabelText(/How will you know it works/)).toHaveValue(scopeNote)
    expect(screen.getByLabelText(/Acceptance check for constraint 1/)).toHaveValue(check)
    expect(attempts).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Create project and open design' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Please retry.')
    expect(
      screen.getByRole('list', { name: 'Project workflow' }).querySelector('[aria-current="step"]'),
    ).toHaveTextContent('Needs retry')
    expect(screen.getByLabelText(/How will you know it works/)).toHaveValue(scopeNote)
    await user.click(screen.getByRole('button', { name: 'Create project and open design' }))
    await user.click(await screen.findByRole('button', { name: 'Start or resume prototype setup' }))
    expect(await screen.findByRole('heading', { name: 'Requirements', exact: true })).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Prototype setup' })).toHaveTextContent(
      'Review requirements',
    )
    expect(
      await screen.findByRole('link', { name: 'Continue to baseline review' }),
    ).toHaveAttribute('href', '/projects/recording-rooms/baselines?setup=prototype')
    await user.click(screen.getByRole('link', { name: 'Overview', exact: true }))
    await screen.findByRole('heading', { name: 'Draft project design' })
    await user.click(screen.getByRole('button', { name: 'Technical overview' }))
    expect(screen.getByRole('heading', { name: 'Review queue' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Room scheduler' })).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'Open Intake' }))
    expect(await screen.findByLabelText('Intake text')).toHaveValue(reviewed)
    expect(window.sessionStorage.getItem('tenor.project-start.v1')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Extract candidates' }))
    expect(await screen.findByText(/0 candidates stored/)).toBeVisible()
  }, 30000)

  it('explains Gemini processing and links to privacy before submission', async () => {
    const user = userEvent.setup()
    renderApp(['/start'])
    const button = await screen.findByRole('button', { name: 'Draft my design' })
    expect(button).toHaveAccessibleDescription(/confidential.*Google’s Gemini.*Human reviewers/)
    await user.click(screen.getByRole('link', { name: 'Privacy' }))
    expect(await screen.findByRole('heading', { name: 'Privacy' })).toBeVisible()
    expect(screen.getByText('Download or delete your data')).toBeVisible()
  })

  it.each(['owner', 'approver'])('takes %s to the pending change', async (role) => {
    const user = userEvent.setup()
    saveSession(`${role}@example.com`)
    const root = '/projects/example'
    const project = {
      id: 'example',
      title: 'Workshop booking',
      role,
      status: 'active',
      workflow_stage: 'Change review',
      next_action: { kind: 'review_change', change_id: 'change-1' },
    }
    const proposal = {
      title: 'Shorter pickup hold',
      rationale: 'Release unused slots sooner.',
      operations: [],
    }
    const run = {
      id: 'run-1',
      hash: 'frozen-report',
      snapshot: {
        baseline_version: 1,
        proposal_revision: 2,
        architecture_number: 1,
        proposal,
        working_versions: [],
        differences: [
          {
            operation: 'edit',
            key: 'REQ-001',
            before: 'Hold for 30 minutes.',
            after: 'Hold for 15 minutes.',
            criterion_after: 'Release at the cutoff.',
          },
        ],
        impacts: [
          {
            artifact_type: 'component',
            artifact_id: 'service',
            name: 'Booking service',
            reach: 'direct',
            path: ['REQ-001', 'Booking service'],
          },
          {
            artifact_type: 'test',
            artifact_id: 'expiry',
            name: 'Expiry check',
            reach: 'direct',
            path: ['REQ-001', 'Expiry check'],
          },
        ],
        coverage_gaps: ['No linked test for simultaneous confirmation.'],
      },
      decision: null,
    }
    const change = {
      id: 'change-1',
      number: 1,
      revision: 2,
      status: 'analyzed',
      description: proposal.title,
      source_baseline_id: 'baseline-1',
      proposal,
      current_run: run,
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, options) => {
        const path = new URL(url, 'http://localhost').pathname.replace('/api/v1', '')
        if (path === root) return Response.json(project)
        if (path === `${root}/baselines`) {
          const baselines = [{ id: 'baseline-1', version: 1 }]
          if (change.result_baseline_id)
            baselines.push({ id: change.result_baseline_id, version: 2 })
          return Response.json(baselines)
        }
        if (path === `${root}/changes/page`) {
          return Response.json({
            items: [{ id: 'newer-draft', number: 2, description: 'Draft scope' }, change],
          })
        }
        if (path === `${root}/changes/change-1`) return Response.json(change)
        if (path.endsWith('/impact-runs')) return Response.json([run])
        if (path.endsWith('/apply')) {
          change.status = 'applied'
          change.result_baseline_id = 'baseline-2'
          return Response.json(change)
        }
        if (path.endsWith('/comments')) return Response.json([])
        if (path.endsWith('/review')) {
          expect(JSON.parse(options.body)).toMatchObject({
            expected_hash: run.hash,
            decision: 'approved',
          })
          run.decision = {
            decision: 'approved',
            created_at: '2026-12-16T10:30:00Z',
            note: 'Confirm the cutoff.',
          }
          change.status = 'approved'
          project.next_action = { kind: 'share_change', change_id: change.id }
          return Response.json(change)
        }
        throw new Error(`Unexpected request to ${url}`)
      }),
    )
    renderApp([role === 'approver' ? root : `${root}/overview`])
    if (role === 'owner') {
      const next = within(await screen.findByRole('region', { name: 'Next action' }))
      expect(next.getAllByRole('link')).toHaveLength(1)
      await user.click(next.getByRole('link', { name: 'Review the analyzed change' }))
    } else {
      expect(
        await screen.findByRole('heading', { name: 'Change ready for approval' }),
      ).toBeVisible()
      expect(screen.getByLabelText('Change request')).toHaveValue(change.id)
    }
    const header = within(screen.getByRole('banner', { name: 'Project header' }))
    expect(header.getByText('Change review')).toBeVisible()
    expect(header.getByText('Build')).toHaveAttribute('aria-current', 'step')
    await user.click(await screen.findByRole('button', { name: 'Approve analyzed change' }))
    await user.click(screen.getByRole('button', { name: 'Approve proposal' }))
    const summary = within(await screen.findByRole('region', { name: 'Share the change decision' }))
    await user.click(summary.getByRole('button', { name: 'Copy change summary' }))
    expect(summary.getByRole('status')).toHaveTextContent('Change summary copied.')
    const copied = await navigator.clipboard.readText()
    expect(copied).toContain('Decision: Approved')
    expect(copied).toContain('Approved wording: Hold for 30 minutes.')
    expect(copied).toContain('Planned tests to rerun: Expiry check')
    expect(copied).toContain('No linked test for simultaneous confirmation.')
    expect(copied).toContain('Impact report: frozen-report')
    await user.click(screen.getByRole('button', { name: 'Apply change and seal B2' }))
    await user.click(screen.getByRole('button', { name: 'Seal B2' }))
    await waitFor(() => expect(summary.queryByRole('status')).not.toBeInTheDocument())
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error())
    try {
      await user.click(summary.getByRole('button', { name: 'Copy change summary' }))
      const fallback = await summary.findByRole('textbox', { name: 'Copy this text to share it' })
      expect(fallback.value).toContain('Applied in baseline B2')
    } finally {
      clipboard.mockRestore()
    }
  })

  it('opens the ready baseline when a client enters a project', async () => {
    saveSession('client@example.com')
    const root = '/projects/workshop'
    const project = {
      id: 'workshop',
      title: 'Workshop booking',
      role: 'approver',
      status: 'active',
      workflow_stage: 'In review',
      next_action: { kind: 'seal_scope' },
    }
    vi.stubGlobal('fetch', async (url) => {
      const path = new URL(url, 'http://localhost').pathname.replace('/api/v1', '')
      if (path === root) return Response.json(project)
      if (path === `${root}/baselines`) return Response.json([])
      if (path === `${root}/baselines/candidate`) {
        return Response.json({
          next_version: 1,
          hash: 'candidate-hash',
          blocking_reasons: [],
          manifest: { title: project.title, requirements: [], clarifications: [] },
        })
      }
      throw new Error(`Unexpected request to ${url}`)
    })

    renderApp([root])
    expect(
      await screen.findByRole('heading', { name: 'Baseline ready for approval' }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Approve and seal B1' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Return with comments' })).toBeEnabled()
    expect(screen.getByRole('list', { name: 'Project progress' })).toHaveTextContent(
      'IdeaBriefReviewApproveBuild',
    )
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Approve')
  })

  it.each([
    ['food-rescue', 'Food rescue pickup coordinator', 'Stores must publish'],
    ['neighborhood-requests', 'Neighborhood service requests', 'Residents must be able'],
    ['appointment-waitlist', 'Cancellation and waitlist manager', 'Customers must be able'],
    ['ai-draft-review', 'Team review inbox for AI drafts', 'Staff must be able'],
  ])('opens %s from the link alone', async (slug, title, brief) => {
    const library = renderApp(['/ideas'])
    const link = await screen.findByRole('link', { name: `View idea: ${title}` })
    expect(link).toHaveAttribute('href', `/ideas/${slug}`)
    const path = link.getAttribute('href')
    library.unmount()
    const detail = renderApp([path])
    const template = await screen.findByRole('link', { name: 'Open this template' })
    const href = template.getAttribute('href')
    expect(href).toBe(`/start?idea=${slug}`)
    detail.unmount()
    renderApp([href])
    expect(await screen.findByLabelText('Project name')).toHaveValue(title)
    expect(screen.getByLabelText('Project brief').value).toContain(brief)
  })

  it('leaves an unknown idea blank even with a saved brief', async () => {
    saveProjectDraft({ title: 'Saved', brief: 'Existing work' })
    renderApp(['/start?idea=constructor'])
    expect(await screen.findByLabelText('Project name')).toHaveValue('')
    expect(screen.getByLabelText('Project brief')).toHaveValue('')
  })

  it('opens an idea as a brief without silently replacing current work', async () => {
    const user = userEvent.setup()
    saveProjectDraft({ title: 'My existing project', brief: 'Keep this draft.' })
    renderApp(['/ideas'])

    await user.click(
      await screen.findByRole('link', { name: 'View idea: Food rescue pickup coordinator' }),
    )
    expect(await screen.findByText(/Volunteers must be able to claim/)).toBeVisible()
    const link = screen.getByRole('link', { name: 'Open this template' })
    expect(link).toHaveAttribute('href', '/start?idea=food-rescue')
    await user.click(link)
    expect(screen.getByLabelText('Project name')).toHaveValue('Food rescue pickup coordinator')
    expect(screen.getByLabelText('Project name')).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Use selected idea' }))
    expect(screen.getByLabelText('Project name')).toHaveValue('Food rescue pickup coordinator')
    expect(screen.getByLabelText('Project brief').value).toContain(
      'Volunteers must be able to claim',
    )
  })

  it('finds an idea by search and opens its standalone page and editable brief', async () => {
    const user = userEvent.setup()
    renderApp(['/ideas'])
    await user.type(await screen.findByRole('searchbox', { name: 'Search ideas' }), 'grain storage')
    expect(screen.getByRole('status')).toHaveTextContent('1 of 1 ideas')
    await user.click(
      screen.getByRole('link', { name: 'View idea: Grain storage inspection log', exact: true }),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Grain storage inspection log' }),
    ).toBeVisible()
    expect(screen.getByRole('heading', { name: 'What to measure' })).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'Open this template' }))
    expect(screen.getByLabelText('Project name')).toHaveValue('Grain storage inspection log')
    expect(screen.getByLabelText('Project brief').value).toContain('Who it serves')
  })

  it('shows ten idea cards, expands the list, and filters by category', async () => {
    const user = userEvent.setup()
    renderApp(['/ideas'])
    expect(await screen.findAllByRole('article')).toHaveLength(10)
    await user.click(screen.getByRole('button', { name: 'Show more' }))
    expect(screen.getAllByRole('article')).toHaveLength(20)
    await user.click(screen.getByRole('button', { name: 'Agriculture' }))
    expect(screen.getAllByRole('article')).toHaveLength(4)
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('keeps saved ideas across visits and removes them from the saved collection', async () => {
    const user = userEvent.setup()
    const title = 'Food rescue pickup coordinator'
    const library = renderApp(['/ideas'])
    await user.click(await screen.findByRole('button', { name: `Save idea: ${title}` }))
    expect(JSON.parse(localStorage.getItem('tenor.savedIdeas.v1'))).toEqual(['food-rescue'])
    library.unmount()

    renderApp(['/ideas'])
    await user.click(await screen.findByRole('button', { name: 'Saved 1' }))
    expect(screen.getAllByRole('article')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: `Remove saved idea: ${title}` }))
    expect(await screen.findByText('No saved ideas yet')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Saved 0' })).toHaveFocus()
    expect(JSON.parse(localStorage.getItem('tenor.savedIdeas.v1') ?? '[]')).toEqual([])
    await user.click(screen.getByRole('button', { name: /^All ideas / }))
    expect(screen.getAllByRole('article')).toHaveLength(10)
  })

  it('focuses idea search with slash and keeps the filtered results across views', async () => {
    const user = userEvent.setup()
    renderApp(['/ideas?group=health&q=clinic+referral'])
    const search = await screen.findByRole('searchbox', { name: 'Search ideas' })
    await user.keyboard('/')
    expect(search).toHaveFocus()
    expect(search).toHaveValue('clinic referral')
    await user.click(screen.getByRole('button', { name: 'List view' }))
    expect(screen.getByRole('button', { name: 'List view', pressed: true })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('1 of 1 ideas')
    await user.click(screen.getByRole('button', { name: 'Grid view' }))
    expect(screen.getByRole('button', { name: 'Grid view', pressed: true })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('1 of 1 ideas')
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(search).toHaveFocus()
    expect(search).toHaveValue('')
    expect(screen.getByLabelText('Project category')).toHaveValue('')
    expect(screen.getAllByRole('article')).toHaveLength(10)
  })

  it('keeps bookmarks from other tabs and limits expanded topics to the selected category', async () => {
    const user = userEvent.setup()
    renderApp(['/ideas'])
    const save = await screen.findByRole('button', {
      name: 'Save idea: Food rescue pickup coordinator',
    })
    localStorage.setItem('tenor.savedIdeas.v1', JSON.stringify(['neighborhood-requests']))
    await user.click(save)
    await user.click(screen.getByRole('button', { name: 'Saved 2' }))
    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.getAllByText('First pilot')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'More topics' }))
    await user.click(screen.getByRole('button', { name: 'Civic tools' }))
    expect(screen.getAllByRole('article')).toHaveLength(1)
    await user.selectOptions(screen.getByLabelText('Project category'), 'health')
    expect(screen.queryByRole('button', { name: 'Civic tools' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All topics' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('connects a new idea to its funding category and matching ideas', async () => {
    const user = userEvent.setup()
    renderApp(['/ideas'])

    await user.selectOptions(await screen.findByLabelText('Project category'), 'health')
    await user.type(screen.getByLabelText('Search ideas'), 'clinic referral')
    await user.click(
      screen.getByRole('link', { name: 'View idea: Clinic referral handoff tracker' }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Clinic referral handoff tracker' }),
    ).toBeVisible()
    expect(screen.getByRole('heading', { name: 'How it could earn revenue' })).toBeVisible()

    await user.click(screen.getByRole('link', { name: 'Funding for Health & accessibility' }))
    expect(
      await screen.findByRole('heading', { name: 'Health & accessibility', level: 2 }),
    ).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Software & AI', level: 2 }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Official details for BIRAC Biotechnology Ignition Grant' }),
    ).toHaveAttribute('href', 'https://birac.nic.in/big.php')

    await user.click(screen.getByRole('link', { name: 'Browse ideas' }))
    expect(await screen.findByLabelText('Project category')).toHaveValue('health')
    expect(
      screen.getByRole('link', { name: 'View idea: Clinic referral handoff tracker' }),
    ).toBeVisible()
  })

  it.each(startupIdeas)('prefills $slug from its URL on a fresh visit and reload', async (idea) => {
    const expected = ideaDraft(idea)
    for (const slug of [idea.slug, idea.legacySlug].filter(Boolean)) {
      const url = `/start?idea=${slug}`
      for (let visit = 0; visit < 2; visit += 1) {
        const view = renderApp([url])
        expect(await screen.findByLabelText('Project name')).toHaveValue(expected.title)
        expect(screen.getByLabelText('Project brief')).toHaveValue(expected.brief)
        view.unmount()
      }
    }
  })

  it('opens a blank form for an unknown idea URL without erasing a saved draft', () => {
    saveProjectDraft({ title: 'Keep this title', brief: 'Keep this brief.' })
    const view = renderApp(['/start?idea=constructor'])
    expect(screen.getByLabelText('Project name')).toHaveValue('')
    expect(screen.getByLabelText('Project brief')).toHaveValue('')
    view.unmount()
    renderApp(['/start'])
    expect(screen.getByLabelText('Project name')).toHaveValue('Keep this title')
  })

  it('keeps the sample public and requires sign-in for personal maps', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    renderApp(['/product#homepage-map'])
    await user.click(await screen.findByText('Explore a sample dependency map'))
    expect(await screen.findByRole('tab', { name: 'Waitlist' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(
      screen.getByText(
        'Sign in to add components, connect them, and save your map to your account.',
      ),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Sign in to edit your map' })).toHaveAttribute(
      'href',
      '/login?returnTo=home-map',
    )
    expect(screen.queryByRole('textbox', { name: 'Component name' })).not.toBeInTheDocument()
  })

  it('opens the product sample in List view on phones and lets visitors switch to the map', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query === '(width < 600px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    renderApp(['/product'])
    await user.click(await screen.findByText('Explore a sample dependency map'))
    const toggle = await screen.findByRole('button', { name: 'List view', pressed: true })
    expect(screen.getByRole('list', { name: 'Components and tests' })).toBeVisible()
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.getByRole('img', { name: 'Cancellation and waitlist manager impact map' }),
    ).toBeVisible()
  })

  it('edits and saves an authenticated map and reopens it with empty browser storage', async () => {
    const user = userEvent.setup()
    const email = 'editor@example.com'
    let signedIn = false
    let account = { account_id: 'test-account', version: 0, map: null }
    const fetchApi = vi.fn(async (url, options) => {
      if (url.endsWith('/auth/session') && options.method === 'POST') {
        signedIn = true
        return Response.json({ email })
      }
      if (!url.endsWith('/account/map')) throw new Error(`Unexpected request to ${url}`)
      if (!signedIn) return Response.json({ detail: 'Sign in' }, { status: 401 })
      if (options.method === 'PUT') {
        const { account_id, expected_version, map } = JSON.parse(options.body)
        expect(account_id).toBe(account.account_id)
        if (account.version !== expected_version) return Response.json({}, { status: 409 })
        account = { ...account, version: account.version + 1, map }
      }
      return Response.json(account)
    })
    vi.stubGlobal('fetch', fetchApi)
    const view = renderApp(['/product'])
    await user.click(await screen.findByRole('link', { name: 'Sign in to edit your map' }))
    await screen.findByRole('heading', { name: 'Sign in' })
    await user.type(screen.getByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Password'), 'test-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    const map = within(await screen.findByRole('region', { name: 'Architecture map' }))
    await user.click(map.getByRole('button', { name: 'Connect' }))
    await user.click(map.getByRole('button', { name: 'Start from selected' }))
    await user.selectOptions(map.getByLabelText('Selected component'), 'REQ-002')
    const name = map.getByRole('textbox', { name: 'Component name' })
    await user.clear(name)
    await user.type(name, 'Portable search')
    await user.click(map.getByText('Set component position'))
    const coordinate = map.getByRole('spinbutton', { name: 'Left / right' })
    await user.clear(coordinate)
    await user.type(coordinate, '4.25')
    await user.tab()
    await user.click(map.getByRole('button', { name: 'Save to account' }))
    expect(await screen.findByText('Map saved to your account.')).toBeInTheDocument()
    expect(account.map.layout['REQ-001'].x).toBe(4.25)
    expect(window.sessionStorage.length).toBe(0)
    expect(window.localStorage.getItem('tenor.trial.architecture.v1')).toBeNull()

    view.unmount()
    clearSession()
    renderApp(['/product'])
    const reopened = within(await screen.findByRole('region', { name: 'Architecture map' }))
    const reopenedName = reopened.getByRole('textbox', { name: 'Component name' })
    await waitFor(() => expect(reopenedName).toHaveValue('Portable search'))
    expect(
      reopened.getByRole('button', {
        name: 'Remove connection from Portable search to Reservations service',
      }),
    ).toBeInTheDocument()

    await user.clear(reopenedName)
    await user.type(reopenedName, 'Unsaved edit')
    account = { ...account, version: 2 }
    await user.click(reopened.getByRole('button', { name: 'Save to account' }))
    expect(await reopened.findByRole('button', { name: 'Open saved map' })).toBeInTheDocument()
    expect(reopenedName).toHaveValue('Unsaved edit')
    await user.click(reopened.getByRole('button', { name: 'Open saved map' }))
    expect(reopenedName).toHaveValue('Portable search')
  })
})
