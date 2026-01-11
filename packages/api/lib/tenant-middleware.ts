import { headers } from 'next/headers'
import { type TenantContext, resolveTenantContext } from '@ecommerce/database'

/**
 * Server-side utility to get tenant from Next.js headers
 */
export async function getTenantFromHeaders(): Promise<TenantContext | null> {
  const headersList = headers()
  const host = headersList.get('host') || ''
  
  // Prefer explicit middleware-provided header when present
  const headerSubdomain = headersList.get('x-tenant-subdomain')?.trim() || null
  let subdomain = headerSubdomain || extractSubdomain(host)

  // Dev/localhost fallback: allow default tenant when no subdomain is present
  if (!subdomain) {
    const isLocal = host.includes('localhost') || host.startsWith('127.0.0.1')
    if (isLocal) {
      subdomain = process.env.DEFAULT_TENANT_SUBDOMAIN || process.env.NEXT_PUBLIC_DEFAULT_TENANT || 'demo'
    }
  }
  
  if (!subdomain) {
    return null
  }
  
  try {
    return await resolveTenantContext(subdomain, 'subdomain')
  } catch (error) {
    console.error('Failed to resolve tenant from headers:', error)
    return null
  }
}

/**
 * Middleware function for Next.js API routes
 */
export function tenantMiddleware() {
  return async (req: any, res: any, next: () => void) => {
    const host = req.headers.host || ''
    const subdomain = extractSubdomain(host)
    
    if (subdomain) {
      try {
        const tenant = await resolveTenantContext(subdomain, 'subdomain')
        req.tenant = tenant
      } catch (error) {
        console.error('Tenant middleware error:', error)
      }
    }
    
    next()
  }
}

/**
 * Extract subdomain from host header
 */
function extractSubdomain(host: string): string | null {
  const hostWithoutPort = host.split(':')[0]
  const parts = hostWithoutPort.split('.')
  
  if (parts.length <= 1) {
    return null
  }
  
  if (parts[parts.length - 1] === 'localhost') {
    return parts.length > 2 ? parts[0] : null
  }
  
  const potentialSubdomain = parts[0]
  if (potentialSubdomain === 'www') {
    return null
  }
  
  return potentialSubdomain
}