import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { api } from '../api/client.js'
import { homeMap, saveMapSignIn, setPendingMap } from './accountMap.js'
import { defaultNodePosition } from './architecture.js'
import { trackEvent } from './analytics.js'

const path = '/account/map'

function saveSnapshot(account, draft, version) {
  const { model, positions } = draft
  const layout = Object.fromEntries(
    model.nodes.map(({ id }, index) => [
      id,
      positions[id] ?? defaultNodePosition(index, model.nodes.length),
    ]),
  )
  return api.put(path, {
    account_id: account.account_id,
    expected_version: version,
    map: { ...model, layout },
  })
}

function fromSnapshot({ layout, ...model }) {
  return { model, positions: layout, saved: true }
}

export function useAccountMap({ draft, pending, restore, notify, onAccountStatus }) {
  const navigate = useNavigate()
  const { hash, search } = useLocation()
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [account, setAccount] = useState(null)
  const [version, setVersion] = useState(0)
  const [conflict, setConflict] = useState(null)
  const [busy, setBusy] = useState(false)
  const editing = useRef(0)
  const opening = useRef(null)
  const inFlight = useRef(false)

  useEffect(() => {
    if (hash === '#homepage-map') {
      document.getElementById('homepage-map')?.scrollIntoView?.()
      document.getElementById('homepage-map-heading')?.focus({ preventScroll: true })
    }
  }, [hash])

  useEffect(() => {
    let active = true
    setLoadFailed(false)
    const controller = new AbortController()
    const request = api.get(path, { signal: controller.signal })
    opening.current = request

    async function open() {
      try {
        const current = await request
        if (!active) return
        setAccount(current)
        onAccountStatus(true)
        if (!pending) {
          if (current.map && editing.current === 0) {
            setVersion(current.version)
            restore(fromSnapshot(current.map))
          }
          return
        }
        if (current.map) {
          setConflict(current)
          return
        }
        if (editing.current || inFlight.current) return
        inFlight.current = true
        setBusy(true)
        try {
          const saved = await saveSnapshot(current, pending, 0)
          trackEvent('map_account_save_succeeded')
          if (!active) return
          setVersion(saved.version)
          if (!editing.current) restore(fromSnapshot(saved.map))
          setPendingMap(null)
          notify(
            editing.current
              ? 'Initial map saved. Save again to include your latest edits.'
              : 'Map saved to your account.',
          )
          void navigate(homeMap, { replace: true })
        } catch (error) {
          if (error.status === 409) {
            const latest = await api.get(path)
            if (active && latest.account_id === current.account_id) setConflict(latest)
          } else {
            trackEvent('map_account_save_failed')
            throw error
          }
        } finally {
          inFlight.current = false
          if (active) setBusy(false)
        }
      } catch (error) {
        if (active && error.status !== 401 && !pending) setLoadFailed(true)
        if (active && pending) {
          notify(
            error.status === 401
              ? 'Sign in again to save your draft.'
              : 'Could not save your draft. Choose Save to account to retry.',
          )
        }
      }
    }

    void open()
    return () => {
      active = false
      controller.abort()
    }
  }, [attempt, pending, restore, notify, onAccountStatus, navigate])

  function signIn() {
    setPendingMap({ model: draft.model, positions: draft.positions })
    void navigate(saveMapSignIn)
  }

  async function save(replace = false) {
    if (inFlight.current) return
    if (draft.model.nodes.some(({ name }) => !name.trim())) {
      notify('Give each component a name before saving.')
      return
    }
    inFlight.current = true
    trackEvent('map_account_save_started')
    setBusy(true)
    const revision = editing.current
    let current = account
    try {
      if (!current) {
        try {
          current = await opening.current
        } catch (error) {
          if (error.status !== 401) current = await api.get(path)
        }
        if (!current) {
          signIn()
          return
        }
        setAccount(current)
        onAccountStatus(true)
      }
      if (!replace && current.map && version === 0) {
        setConflict(current)
        return
      }
      const saved = await saveSnapshot(current, draft, replace ? conflict.version : version)
      trackEvent('map_account_save_succeeded')
      setAccount(saved)
      setVersion(saved.version)
      setConflict(null)
      if (revision === editing.current) restore(fromSnapshot(saved.map))
      if (new URLSearchParams(search).get('map') === 'save') {
        setPendingMap(null)
        void navigate(homeMap, { replace: true })
      }
      notify(
        revision === editing.current
          ? 'Map saved to your account.'
          : 'Map saved. Save again to include your latest edits.',
      )
    } catch (error) {
      trackEvent('map_account_save_failed')
      if (error.status === 409) {
        try {
          const latest = await api.get(path)
          if (latest.account_id !== current.account_id)
            throw new Error('The signed-in account has changed.')
          setAccount(latest)
          setConflict(latest)
        } catch {
          notify('Could not check the saved map. Check your sign-in and try again.')
        }
      } else if (error.status === 401 && current) {
        notify('Your session ended. Sign in again in another tab, then retry here.')
      } else {
        notify(
          error.status === 403
            ? 'Check that you are signed in to the original account, then retry.'
            : `Could not save the map. ${error.message}`,
        )
      }
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  function openSaved() {
    setAccount(conflict)
    setVersion(conflict.version)
    restore(fromSnapshot(conflict.map))
    setConflict(null)
    if (pending) {
      setPendingMap(null)
      void navigate(homeMap, { replace: true })
    }
    notify('Opened your saved map.')
  }

  return {
    signedIn: Boolean(account),
    loadFailed,
    retry: () => setAttempt((value) => value + 1),
    version,
    conflict,
    busy,
    save,
    openSaved,
    hasEdits: editing.current > 0,
    markEdited: () => {
      editing.current += 1
    },
  }
}
