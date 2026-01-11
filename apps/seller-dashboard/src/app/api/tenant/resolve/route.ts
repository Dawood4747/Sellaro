import { NextResponse } from 'next/server'
import { resolveTenantContext, resolveTenantContextById } from '@ecommerce/database'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const input = searchParams.get('subdomain') || searchParams.get('identifier') || ''

  if (!input) {
    return NextResponse.json({ error: 'Missing tenant identifier (subdomain or tenantId)' }, { status: 400 })
  }

  // Try resolve by subdomain first
  const bySub = await resolveTenantContext(input, 'subdomain')
  if (bySub) {
    return NextResponse.json(bySub)
  }

  // Then try by domain
  const byDomain = await resolveTenantContext(input, 'domain')
  if (byDomain) {
    return NextResponse.json(byDomain)
  }

  // Fallback: try treat input as tenant ID
  const byId = await resolveTenantContextById(input)
  if (byId) {
    return NextResponse.json(byId)
  }

  return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })
}