// import { type CreateNextContextOptions } from '@trpc/server/adapters/next'
import { type TenantContext, resolveTenantContext, resolveTenantContextById, createTenantPrisma, prisma } from '@ecommerce/database'
// import { getServerSession as getServerSessionApp } from 'next-auth'
import { authOptions } from '@ecommerce/auth'

/**
 * tRPC context with tenant isolation and authentication
 */
export interface TRPCContext {
  tenant: TenantContext | null
  prisma: ReturnType<typeof createTenantPrisma> | null
  globalPrisma: typeof prisma
  session: any | null
  req?: any
  res?: any
}

/**
 * Creates tRPC context with tenant resolution from headers and authentication
 */
export async function createTRPCContext(opts: { req: any; res?: any }): Promise<TRPCContext> {
  const { req, res } = opts

  // Temporarily skip NextAuth session retrieval to isolate res.getHeader error origin
  let session: any = null

  // Extract tenant information from headers or session
  const host = (req.headers as any)?.host || ''
  // Prefer explicit middleware-provided header when present
  const headerSubdomain = (req.headers as any)?.['x-tenant-subdomain']?.toString()?.trim() || null
  let subdomain = headerSubdomain || extractSubdomain(host)

  // Dev/localhost fallback: allow default tenant when no subdomain is present
  if (!subdomain) {
    const isLocal = host.includes('localhost') || host.startsWith('127.0.0.1')
    if (isLocal) {
      subdomain = process.env.DEFAULT_TENANT_SUBDOMAIN || process.env.NEXT_PUBLIC_DEFAULT_TENANT || 'demo'
    }
  }
  
  let tenant: TenantContext | null = null
  let tenantPrisma = null

  // First try to get tenant from subdomain (for storefront)
  if (subdomain) {
    try {
      tenant = await resolveTenantContext(subdomain, 'subdomain')
      if (tenant) {
        tenantPrisma = createTenantPrisma(tenant)
      }
    } catch (error) {
      console.error('Failed to resolve tenant context from subdomain:', error)
    }
  }

  // If no tenant from subdomain and user is authenticated, use session tenant (for seller dashboard)
  if (!tenant && session?.user) {
    const userTenantId = (session.user as any).tenantId
    if (userTenantId) {
      try {
        tenant = await resolveTenantContextById(userTenantId)
        if (tenant) {
          tenantPrisma = createTenantPrisma(tenant)
        }
      } catch (error) {
        console.error('Failed to resolve tenant context from session:', error)
      }
    }
  }

  // If user is authenticated and we have tenant context, verify they belong to this tenant
  if (session?.user && tenant) {
    const userTenantId = (session.user as any).tenantId
    if (userTenantId && userTenantId !== tenant.tenantId) {
      console.warn('User tenant mismatch:', { userTenantId, contextTenantId: tenant.tenantId })
      // Clear tenant context for security
      tenant = null
      tenantPrisma = null
    }
  }

  return {
    tenant,
    prisma: tenantPrisma,
    globalPrisma: prisma,
    session,
    req,
    res,
  }
}

/**
 * Extracts subdomain from host header
 * Examples:
 * - demo.localhost:3000 -> demo
 * - store.example.com -> store
 * - localhost:3000 -> null (no subdomain)
 */
function extractSubdomain(host: string): string | null {
  // Remove port if present
  const hostWithoutPort = host.split(':')[0]
  
  // Split by dots
  const parts = hostWithoutPort.split('.')
  
  // If only one part (like 'localhost'), no subdomain
  if (parts.length <= 1) {
    return null
  }
  
  // If localhost with subdomain (demo.localhost)
  if (parts[parts.length - 1] === 'localhost') {
    return parts.length > 2 ? parts[0] : null
  }
  
  // For regular domains (store.example.com), first part is subdomain
  // But skip 'www' as it's not a tenant subdomain
  const potentialSubdomain = parts[0]
  if (potentialSubdomain === 'www') {
    return null
  }
  
  return potentialSubdomain
}