import { z } from 'zod'
import { router } from '../lib/trpc'
import { superAdminProcedure } from '../lib/trpc'
import { TRPCError } from '@trpc/server'

/**
 * Platform administration router (SUPER_ADMIN only)
 * Provides cross-tenant management endpoints using global Prisma.
 */
export const platformRouter = router({
  /**
   * List tenants with pagination and optional filters
   */
  listTenants: superAdminProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(20),
        offset: z.number().min(0).default(0),
        status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
        search: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any = {}

      if (input.status) {
        where.status = input.status
      }

      if (input.search) {
        where.OR = [
          { name: { contains: input.search, mode: 'insensitive' } },
          { subdomain: { contains: input.search, mode: 'insensitive' } },
          { domain: { contains: input.search, mode: 'insensitive' } },
        ]
      }

      const [tenants, total] = await Promise.all([
        ctx.globalPrisma.tenant.findMany({
          where,
          select: {
            id: true,
            name: true,
            subdomain: true,
            domain: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: input.limit,
          skip: input.offset,
        }),
        ctx.globalPrisma.tenant.count({ where }),
      ])

      return {
        tenants,
        total,
        hasMore: input.offset + input.limit < total,
      }
    }),

  /**
   * Get tenant by ID
   */
  getTenant: superAdminProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const tenant = await ctx.globalPrisma.tenant.findUnique({
        where: { id: input.id },
        select: {
          id: true,
          name: true,
          subdomain: true,
          domain: true,
          status: true,
          settings: true,
          createdAt: true,
          updatedAt: true,
        },
      })

      if (!tenant) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Tenant not found',
        })
      }

      return tenant
    }),

  /**
   * Update tenant status (activate/suspend)
   */
  updateTenantStatus: superAdminProcedure
    .input(z.object({ id: z.string(), status: z.enum(['ACTIVE', 'SUSPENDED']) }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.globalPrisma.tenant.update({
        where: { id: input.id },
        data: { status: input.status, updatedAt: new Date() },
        select: {
          id: true,
          name: true,
          status: true,
          updatedAt: true,
        },
      })

      return updated
    }),

  /**
   * Impersonate a tenant (returns a lightweight payload to initiate context switch)
   * NOTE: Full implementation should integrate with NextAuth and audit logging.
   */
  impersonateTenant: superAdminProcedure
    .input(z.object({ tenantId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const tenant = await ctx.globalPrisma.tenant.findUnique({
        where: { id: input.tenantId },
        select: { id: true, subdomain: true, name: true, status: true },
      })

      if (!tenant) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Tenant not found',
        })
      }

      if (tenant.status !== 'ACTIVE') {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Cannot impersonate an inactive/suspended tenant',
        })
      }

      // In a future step, issue a signed token or set a secure cookie
      // For now, return data the Platform Admin UI can use to navigate
      return {
        success: true,
        tenant,
        // e.g., admin portal URL you can open with x-tenant-subdomain header
        targetUrl: `/onboarding`,
      }
    }),
})

export type PlatformRouter = typeof platformRouter