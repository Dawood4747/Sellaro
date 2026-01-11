import { initTRPC, TRPCError } from '@trpc/server'
import superjson from 'superjson'
import { ZodError } from 'zod'
import { createTRPCContext, type TRPCContext } from './trpc-context'

/**
 * Initialize tRPC
 */
const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    }
  },
})

/**
 * Create a server-side caller
 */
export const createCallerFactory = t.createCallerFactory

/**
 * Router and procedure helpers
 */
export const router = t.router
export const publicProcedure = t.procedure

/**
 * Tenant-scoped procedure
 * Automatically ensures tenant context exists and provides tenant-scoped Prisma client
 */
export const tenantProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.tenant || !ctx.prisma) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'Tenant context is required',
    })
  }

  return next({
    ctx: {
      ...ctx,
      tenant: ctx.tenant, // TypeScript will now know tenant is not null
      prisma: ctx.prisma, // TypeScript will now know prisma is not null
    },
  })
})

/**
 * Protected procedure (requires authentication)
 */
export const protectedProcedure = tenantProcedure.use(async ({ ctx, next }) => {
  // Check if user is authenticated via NextAuth session
  if (!ctx.session?.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'Authentication required',
    })
  }

  const user = ctx.session.user as any
  
  // Verify user belongs to the current tenant
  if (user.tenantId !== ctx.tenant.tenantId) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'Access denied for this tenant',
    })
  }
  
  return next({
    ctx: {
      ...ctx,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        tenant: user.tenant,
      },
    },
  })
})

/**
 * Admin procedure (requires admin+ role)
 */
export const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  const allowedRoles = ['OWNER', 'ADMIN']
  
  if (!allowedRoles.includes(ctx.user.role)) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: `Access denied. Required roles: ${allowedRoles.join(', ')}`,
    })
  }
  
  return next({ ctx })
})

/**
 * Owner procedure (requires owner role)
 */
export const ownerProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.role !== 'OWNER') {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'Access denied. Owner role required.',
    })
  }
  
  return next({ ctx })
})

/**
 * Super admin procedure (platform-level, does NOT require tenant context)
 * Use this for platform administration endpoints that operate across tenants.
 */
export const superAdminProcedure = publicProcedure.use(async ({ ctx, next }) => {
  // Must be authenticated
  if (!ctx.session?.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'Authentication required',
    })
  }

  const user = ctx.session.user as any

  // Must have SUPER_ADMIN role
  if (user.role !== 'SUPER_ADMIN') {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'Access denied. SUPER_ADMIN role required.',
    })
  }

  // Attach minimal user to ctx for downstream usage
  return next({
    ctx: {
      ...ctx,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        tenant: user.tenant,
      },
    },
  })
})

/**
 * Export context creator for Next.js API routes
 */
export { createTRPCContext }
export type { TRPCContext }