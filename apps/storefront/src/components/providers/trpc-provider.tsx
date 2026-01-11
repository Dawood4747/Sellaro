'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { httpBatchLink } from '@trpc/client'
import { createTRPCReact } from '@trpc/react-query'
import { useState } from 'react'
import superjson from 'superjson'
// import { type AppRouter } from '@ecommerce/api'
// export const trpc = createTRPCReact<AppRouter>({})
import { trpc } from '../../lib/trpc'
import { useTenant } from './tenant-context'

export function TRPCProvider({ children }: { children: React.ReactNode }) {
  const tenant = useTenant()
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes
      },
    },
  }))

  const [trpcClient] = useState(() =>
    trpc.createClient({
      transformer: superjson,
      links: [
        httpBatchLink({
          url: '/api/trpc',
          headers() {
            const headers: Record<string, string> = {}
            if (tenant?.subdomain) {
              headers['x-tenant-subdomain'] = tenant.subdomain
            }
            return headers
          },
        }),
      ],
    })
  )

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </trpc.Provider>
  )
}