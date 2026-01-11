import { z } from 'zod'
import { router, publicProcedure, tenantProcedure } from '../lib/trpc'
import { TRPCError } from '@trpc/server'
import Stripe from 'stripe'

// Initialize Stripe
const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Stripe secret key not configured',
    })
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-08-27.basil',
  })
}

/**
 * Tenant management router
 */
export const tenantRouter = router({
  /**
   * Get current tenant information
   */
  getCurrent: tenantProcedure.query(async ({ ctx }) => {
    const tenant = await ctx.prisma.tenant.findUnique({
      where: { id: ctx.tenant.tenantId },
      select: {
        id: true,
        name: true,
        domain: true,
        subdomain: true,
        settings: true,
        status: true,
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
   * Update tenant settings
   */
  updateSettings: tenantProcedure
    .input(
      z.object({
        settings: z.record(z.any()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const updatedTenant = await ctx.prisma.tenant.update({
        where: { id: ctx.tenant.tenantId },
        data: {
          settings: input.settings,
          updatedAt: new Date(),
        },
        select: {
          id: true,
          name: true,
          settings: true,
          updatedAt: true,
        },
      })

      return updatedTenant
    }),

  /**
   * Check subdomain availability (public endpoint for onboarding)
   */
  checkSubdomainAvailability: publicProcedure
    .input(
      z.object({
        subdomain: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/),
      })
    )
    .query(async ({ ctx, input }) => {
      const existingTenant = await ctx.globalPrisma.tenant.findUnique({
        where: { subdomain: input.subdomain },
        select: { id: true },
      })

      return {
        available: !existingTenant,
        subdomain: input.subdomain,
      }
    }),

  /**
   * Create new tenant (public endpoint for onboarding)
   */
  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        subdomain: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/),
        domain: z.string().optional(),
        ownerEmail: z.string().email(),
        ownerName: z.string().min(1).max(100),
        settings: z.record(z.any()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Check if subdomain is already taken
      const existingTenant = await ctx.globalPrisma.tenant.findUnique({
        where: { subdomain: input.subdomain },
        select: { id: true },
      })

      if (existingTenant) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'Subdomain is already taken',
        })
      }

      // Create tenant with default settings
      const defaultSettings = {
        currency: 'USD',
        timezone: 'America/New_York',
        locale: 'en-US',
        theme: {
          primaryColor: '#3b82f6',
          secondaryColor: '#64748b',
          fontFamily: 'Inter',
        },
        features: {
          aiAgents: true,
          fintech: false,
          marketplace: false,
          mobileApp: false,
        },
        ...input.settings,
      }

      let stripeOnboardingUrl: string | null = null
      
      const result = await ctx.globalPrisma.$transaction(async (tx) => {
        // Create tenant
        const tenant = await tx.tenant.create({
          data: {
            name: input.name,
            subdomain: input.subdomain,
            domain: input.domain || `${input.subdomain}.localhost`,
            settings: JSON.stringify(defaultSettings),
            status: 'TRIAL',
          },
        })

        // Create owner user
        const owner = await tx.user.create({
          data: {
            tenantId: tenant.id,
            email: input.ownerEmail,
            name: input.ownerName,
            role: 'OWNER',
            status: 'ACTIVE',
          },
        })

        // Create default categories
        await tx.category.createMany({
          data: [
            {
              tenantId: tenant.id,
              name: 'General',
              slug: 'general',
              description: 'General products',
            },
            {
              tenantId: tenant.id,
              name: 'Featured',
              slug: 'featured',
              description: 'Featured products',
            },
          ],
        })

        // Create default wallet
        const wallet = await tx.wallet.create({
          data: {
            tenantId: tenant.id,
            currency: defaultSettings.currency,
            balance: 0,
            availableBalance: 0,
            status: 'ACTIVE',
          },
        })

        // Create Stripe Connect account for the tenant
        let stripeAccountId: string | null = null
        try {
          const stripe = getStripe()
          const account = await stripe.accounts.create({
            type: 'express',
            country: 'US',
            email: input.ownerEmail,
            business_type: 'company',
            company: {
              name: input.name,
            },
            capabilities: {
              card_payments: { requested: true },
              transfers: { requested: true },
            },
          })
          
          stripeAccountId = account.id
          
          // Update tenant with Stripe account ID
          await tx.tenant.update({
            where: { id: tenant.id },
            data: {
              stripeAccountId: account.id,
              stripeAccountStatus: 'pending',
            },
          })
          
          // Create account link for onboarding
          const accountLink = await stripe.accountLinks.create({
            account: account.id,
            refresh_url: `${process.env.NEXTAUTH_URL}/onboarding?step=stripe-connect`,
            return_url: `${process.env.NEXTAUTH_URL}/onboarding/success`,
            type: 'account_onboarding',
          })
          
          // Store the onboarding URL for the frontend
          stripeOnboardingUrl = accountLink.url
        } catch (stripeError) {
          console.error('Failed to create Stripe Connect account:', stripeError)
          // Don't fail the tenant creation if Stripe fails, just log the error
          // The tenant can complete Stripe onboarding later
        }

        return {
          tenant: {
            id: tenant.id,
            name: tenant.name,
            subdomain: tenant.subdomain,
            domain: tenant.domain,
            status: tenant.status,
            stripeAccountId: stripeAccountId,
          },
          owner: {
            id: owner.id,
            email: owner.email,
            name: owner.name,
            role: owner.role,
          },
          wallet: {
            id: wallet.id,
            currency: wallet.currency,
            balance: wallet.balance,
          },
        }
      })

      return {
        ...result,
        stripeOnboardingUrl,
      }
    }),

  /**
   * Get tenant statistics
   */
  getStats: tenantProcedure.query(async ({ ctx }) => {
    const [
      productCount,
      orderCount,
      userCount,
      totalRevenue,
    ] = await Promise.all([
      ctx.prisma.product.count({
        where: { status: 'ACTIVE' },
      }),
      ctx.prisma.order.count(),
      ctx.prisma.user.count(),
      ctx.prisma.order.aggregate({
        where: { 
          status: { in: ['DELIVERED', 'CONFIRMED'] },
          paymentStatus: 'PAID',
        },
        _sum: { total: true },
      }),
    ])

    return {
      products: productCount,
      orders: orderCount,
      users: userCount,
      revenue: totalRevenue._sum.total || 0,
    }
  }),
})