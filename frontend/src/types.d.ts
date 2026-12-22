import '@tanstack/react-query'
import 'react'
import type { components } from './api/schema'

declare global {
  type ApiModels = components['schemas']
  interface Navigator {
    readonly connection?: { saveData?: boolean }
    readonly globalPrivacyControl?: boolean
  }
}

declare module 'react' {
  interface CSSProperties {
    '--packet-duration'?: string
    '--trace-delay'?: string
  }
}

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: Error & {
      status?: number
      requestId?: string | null
      retryAfter?: number | null
      payload?: { detail?: { reasons?: ApiModels['BaselineBlocker'][] } }
    }
  }
}
