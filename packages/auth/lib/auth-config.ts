import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from '@ecommerce/database'
import bcrypt from 'bcryptjs'

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        tenantId: { label: 'Tenant ID', type: 'text' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password || !credentials?.tenantId) {
          return null
        }

        try {
          // Find user with tenant association
          const user = await prisma.user.findFirst({
            where: {
              email: credentials.email,
              tenantId: credentials.tenantId
            },
            include: {
              tenant: true
            }
          })

          if (!user || !user.password) {
            return null
          }

          // Verify password
          const isPasswordValid = await bcrypt.compare(credentials.password, user.password)
          if (!isPasswordValid) {
            return null
          }

          // Return user data in NextAuth format
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            tenantId: user.tenantId,
            tenant: user.tenant
          }
        } catch (error) {
          console.error('Auth error:', error)
          return null
        }
      }
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!
    })
  ],
  session: {
    strategy: 'jwt'
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as any).role
        token.tenantId = (user as any).tenantId
        token.tenant = (user as any).tenant
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        ;(session.user as any).id = token.sub!
        ;(session.user as any).role = token.role
        ;(session.user as any).tenantId = token.tenantId
        ;(session.user as any).tenant = token.tenant
      }
      return session
    },
    async signIn({ user, account, profile }) {
      // For OAuth providers, we need to handle tenant association
      if (account?.provider === 'google') {
        // For now, we'll require manual tenant association
        // In a real app, you might have a tenant selection flow
        return true
      }
      return true
    }
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error'
  },
  secret: process.env.NEXTAUTH_SECRET
}

// RBAC middleware function
export function createAuthMiddleware() {
  return async function authMiddleware(req: any, res: any, next: any) {
    // This would be used in tRPC context or API routes
    // Implementation depends on the specific framework
    next()
  }
}

// Enhanced RBAC middleware for tRPC
export function createTRPCAuthMiddleware() {
  return async function tRPCAuthMiddleware(opts: any) {
    const { ctx } = opts
    
    // Check if user is authenticated
    if (!ctx.session?.user) {
      throw new Error('UNAUTHORIZED')
    }
    
    return opts.next({
      ctx: {
        ...ctx,
        user: ctx.session.user
      }
    })
  }
}

// Role-based middleware factory
export function requireRole(requiredRole: string) {
  return async function roleMiddleware(opts: any) {
    const { ctx } = opts
    
    if (!ctx.session?.user) {
      throw new Error('UNAUTHORIZED')
    }
    
    const userRole = ctx.session.user.role
    const roleHierarchy = {
      SUPER_ADMIN: 6,
      VIEWER: 1,
      SELLER: 2,
      MANAGER: 3,
      ADMIN: 4,
      OWNER: 5
    }
    
    const userLevel = roleHierarchy[userRole as keyof typeof roleHierarchy] || 0
    const requiredLevel = roleHierarchy[requiredRole as keyof typeof roleHierarchy] || 0
    
    if (userLevel < requiredLevel) {
      throw new Error('FORBIDDEN')
    }
    
    return opts.next({
      ctx: {
        ...ctx,
        user: ctx.session.user
      }
    })
  }
}

// Permission-based middleware factory
export function requirePermission(permission: string) {
  return async function permissionMiddleware(opts: any) {
    const { ctx } = opts
    
    if (!ctx.session?.user) {
      throw new Error('UNAUTHORIZED')
    }
    
    const { hasPermission } = await import('./auth-utils')
    
    if (!hasPermission(ctx.session.user, permission)) {
      throw new Error('FORBIDDEN')
    }
    
    return opts.next({
      ctx: {
        ...ctx,
        user: ctx.session.user
      }
    })
  }
}