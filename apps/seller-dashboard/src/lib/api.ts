import { createTRPCReact } from '@trpc/react-query'
import type { AppRouter } from '@ecommerce/api'

export const api = createTRPCReact<AppRouter>()