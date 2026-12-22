import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    // A disconnected write must report a failure, never replay under a later session.
    mutations: { networkMode: 'always', retry: false },
    queries: {
      retry: (failureCount, error) =>
        failureCount < 1 && !error?.retryAfter && !(error?.status >= 400 && error.status < 500),
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
})
