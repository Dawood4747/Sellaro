import { z } from 'zod'
import { router, publicProcedure, protectedProcedure, ownerProcedure, adminProcedure } from '../lib/trpc'
import { TRPCError } from '@trpc/server'
import { hasPermission } from '@ecommerce/auth'

/**
 * User management router with CRUD operations and role management
 */
export const userRouter = router({
  /**
   * Get current user profile
   */
  getProfile: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.prisma.user.findUnique({
      where: { id: ctx.user.id },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
            domain: true,
            status: true,
            settings: true,
          },
        },
      },
    })

    if (!user) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'User not found',
      })
    }

    return user
  }),

  /**
   * Update current user profile
   */
  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100).optional(),
        settings: z.record(z.any()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const updatedUser = await ctx.prisma.user.update({
        where: { id: ctx.user.id },
        data: {
          ...input,
          updatedAt: new Date(),
        },
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
              subdomain: true,
              domain: true,
              status: true,
            },
          },
        },
      })

      return updatedUser
    }),

  /**
   * Get all users in tenant (admin+ only)
   */
  getUsers: adminProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(10),
        offset: z.number().min(0).default(0),
        role: z.enum(['OWNER', 'ADMIN', 'MANAGER', 'SELLER', 'VIEWER']).optional(),
        status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
        search: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any = {
        tenantId: ctx.tenant.tenantId,
      }

      if (input.role) {
        where.role = input.role
      }

      if (input.status) {
        where.status = input.status
      }

      if (input.search) {
        where.OR = [
          { name: { contains: input.search, mode: 'insensitive' } },
          { email: { contains: input.search, mode: 'insensitive' } },
        ]
      }

      const [users, total] = await Promise.all([
        ctx.prisma.user.findMany({
          where,
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: input.limit,
          skip: input.offset,
        }),
        ctx.prisma.user.count({ where }),
      ])

      return {
        users,
        total,
        hasMore: input.offset + input.limit < total,
      }
    }),

  /**
   * Get user by ID (admin+ only)
   */
  getUser: adminProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ ctx, input }) => {
      const user = await ctx.prisma.user.findUnique({
        where: {
          id: input.userId,
          tenantId: ctx.tenant.tenantId,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          settings: true,
          createdAt: true,
          updatedAt: true,
        },
      })

      if (!user) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'User not found',
        })
      }

      return user
    }),

  /**
   * Create new user (owner only)
   */
  createUser: ownerProcedure
    .input(
      z.object({
        email: z.string().email(),
        name: z.string().min(1).max(100),
        role: z.enum(['ADMIN', 'MANAGER', 'SELLER', 'VIEWER']).default('SELLER'),
        sendInvite: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Check if user already exists in this tenant
      const existingUser = await ctx.prisma.user.findUnique({
        where: {
          tenantId_email: {
            tenantId: ctx.tenant.tenantId,
            email: input.email,
          },
        },
      })

      if (existingUser) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'User with this email already exists in this tenant',
        })
      }

      // Create user
      const user = await ctx.prisma.user.create({
        data: {
          tenantId: ctx.tenant.tenantId,
          email: input.email,
          name: input.name,
          role: input.role,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          createdAt: true,
        },
      })

      // TODO: Send invitation email if sendInvite is true
      if (input.sendInvite) {
        // This would integrate with email service
        console.log(`Invitation email would be sent to ${input.email}`)
      }

      return user
    }),

  /**
   * Update user (admin+ only, with restrictions)
   */
  updateUser: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        name: z.string().min(1).max(100).optional(),
        role: z.enum(['ADMIN', 'MANAGER', 'SELLER', 'VIEWER']).optional(),
        status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
        settings: z.record(z.any()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { userId, ...updateData } = input

      // Prevent users from modifying themselves in certain ways
      if (userId === ctx.user.id) {
        if (updateData.role || updateData.status) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Cannot change your own role or status',
          })
        }
      }

      // Only owners can assign ADMIN role
      if (updateData.role === 'ADMIN' && ctx.user.role !== 'OWNER') {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Only owners can assign admin role',
        })
      }

      const updatedUser = await ctx.prisma.user.update({
        where: {
          id: userId,
          tenantId: ctx.tenant.tenantId,
        },
        data: {
          ...updateData,
          updatedAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          updatedAt: true,
        },
      })

      return updatedUser
    }),

  /**
   * Delete user (owner only)
   */
  deleteUser: ownerProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Prevent owners from deleting themselves
      if (input.userId === ctx.user.id) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Cannot delete your own account',
        })
      }

      // Check if user exists in this tenant
      const user = await ctx.prisma.user.findUnique({
        where: {
          id: input.userId,
          tenantId: ctx.tenant.tenantId,
        },
      })

      if (!user) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'User not found',
        })
      }

      // Soft delete by setting status to INACTIVE
      // In a real implementation, you might want to anonymize data or hard delete
      await ctx.prisma.user.update({
        where: { id: input.userId },
        data: {
          status: 'INACTIVE',
          updatedAt: new Date(),
        },
      })

      return { success: true }
    }),

  /**
   * Invite user to tenant (admin+ only)
   */
  inviteUser: adminProcedure
    .input(
      z.object({
        email: z.string().email(),
        role: z.enum(['ADMIN', 'MANAGER', 'SELLER', 'VIEWER']).default('SELLER'),
        message: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Only owners can invite admins
      if (input.role === 'ADMIN' && ctx.user.role !== 'OWNER') {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Only owners can invite admin users',
        })
      }

      // Check if user already exists
      const existingUser = await ctx.prisma.user.findUnique({
        where: {
          tenantId_email: {
            tenantId: ctx.tenant.tenantId,
            email: input.email,
          },
        },
      })

      if (existingUser) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'User already exists in this tenant',
        })
      }

      // Create user with INACTIVE status until they accept invitation
      const user = await ctx.prisma.user.create({
        data: {
          tenantId: ctx.tenant.tenantId,
          email: input.email,
          role: input.role,
          status: 'INACTIVE', // Will be activated when they accept invitation
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
        },
      })

      // TODO: Send invitation email
      console.log(`Invitation email would be sent to ${input.email} with message: ${input.message || 'Default invitation message'}`)

      return {
        success: true,
        user,
        message: 'Invitation sent successfully',
      }
    }),

  /**
   * Get user permissions (for current user)
   */
  getPermissions: protectedProcedure.query(async ({ ctx }) => {
    const permissions = [
      'products:read',
      'products:write', 
      'products:delete',
      'orders:read',
      'orders:write',
      'users:read',
      'users:write',
      'settings:read',
      'settings:write',
      'analytics:read',
    ]

    const userPermissions = permissions.filter(permission => 
      hasPermission(ctx.user, permission)
    )

    return {
      role: ctx.user.role,
      permissions: userPermissions,
    }
  }),

  /**
   * Check specific permission
   */
  checkPermission: protectedProcedure
    .input(z.object({ permission: z.string() }))
    .query(async ({ ctx, input }) => {
      return {
        hasPermission: hasPermission(ctx.user, input.permission),
      }
    }),
})