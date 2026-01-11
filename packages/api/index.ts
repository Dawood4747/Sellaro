import { router } from './lib/trpc'
import { tenantRouter } from './routers/tenant'
import { productRouter } from './routers/product'
import { userRouter } from './routers/user'
import { cartRouter } from './routers/cart'
import { checkoutRouter } from './routers/checkout'
import { searchRouter } from './routers/search'
import { platformRouter } from './routers/platform'
import { promotionsRouter } from './routers/promotions'

/**
 * Main application router
 * Combines all feature routers with proper tenant isolation
 */
export const appRouter = router({
  tenant: tenantRouter,
  product: productRouter,
  user: userRouter,
  cart: cartRouter,
  checkout: checkoutRouter,
  search: searchRouter,
  platform: platformRouter,
  promotions: promotionsRouter,
})

export type AppRouter = typeof appRouter

// Export tRPC utilities
export { createTRPCContext } from './lib/trpc'
export { tenantMiddleware, getTenantFromHeaders } from './lib/tenant-middleware'
export type { TRPCContext } from './lib/trpc-context'
export type { TenantContext } from '@ecommerce/database'