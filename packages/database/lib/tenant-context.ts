import { PrismaClient } from '@prisma/client'
import { prisma } from '../index'

export interface TenantContext {
  tenantId: string
  subdomain?: string
  domain?: string
}

/**
 * Creates a tenant-scoped Prisma client that automatically filters queries by tenant ID
 * For now, we'll return the regular prisma client and handle tenant filtering in the tRPC procedures
 */
export function createTenantPrisma(context: TenantContext) {
  // TODO: Implement proper tenant-scoped client with Prisma extensions
  // For now, return regular client - tenant filtering is handled in tRPC middleware
  return prisma
}

/**
 * Models that have tenantId field for multi-tenant isolation
 */
const TENANT_MODELS = [
  'Tenant',
  'User', 
  'Product',
  'Category',
  'Order',
  'Promotion',
  'Integration',
  'Wallet',
  'MicroLoan',
  'MarketplaceListing',
  'MobileApp',
  'KYCVerification',
  'LoyaltyProgram',
  'ReferralProgram',
  'InfluencerCollab',
  'GrowthScore',
  'AIPlaybook',
  'Achievement',
  'AIAgent'
]

function hasTenanIdField(model: string): boolean {
  return TENANT_MODELS.includes(model)
}

/**
 * Resolves tenant context from subdomain or domain
 */
export async function resolveTenantContext(
  identifier: string,
  type: 'subdomain' | 'domain' = 'subdomain'
): Promise<TenantContext | null> {
  const tenant = await prisma.tenant.findFirst({
    where: {
      [type]: identifier,
      status: 'ACTIVE'
    },
    select: {
      id: true,
      subdomain: true,
      domain: true
    }
  })

  if (!tenant) {
    return null
  }

  return {
    tenantId: tenant.id,
    subdomain: tenant.subdomain || undefined,
    domain: tenant.domain || undefined
  }
}

/**
 * Resolves tenant context from tenant ID
 */
export async function resolveTenantContextById(
  tenantId: string
): Promise<TenantContext | null> {
  const tenant = await prisma.tenant.findFirst({
    where: {
      id: tenantId,
      status: 'ACTIVE'
    },
    select: {
      id: true,
      subdomain: true,
      domain: true
    }
  })

  if (!tenant) {
    return null
  }

  return {
    tenantId: tenant.id,
    subdomain: tenant.subdomain,
    domain: tenant.domain
  }
}

export type TenantPrisma = ReturnType<typeof createTenantPrisma>