import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Middleware to handle tenant resolution and routing
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hostname = request.headers.get('host') || ''
  
  // Extract subdomain
  const subdomain = extractSubdomain(hostname)
  
  // Skip middleware for API routes, static files, and Next.js internals
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }
  
  // Add tenant information to headers for server components
  const response = NextResponse.next()
  
  if (subdomain) {
    response.headers.set('x-tenant-subdomain', subdomain)
  }
  
  response.headers.set('x-tenant-hostname', hostname)
  
  return response
}

/**
 * Extract subdomain from hostname
 */
function extractSubdomain(hostname: string): string | null {
  // Remove port if present
  const hostWithoutPort = hostname.split(':')[0]
  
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

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}