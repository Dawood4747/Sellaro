import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { createTenantPrisma, resolveTenantContext, DatabaseMigrations } from '../index'

describe('Database Setup', () => {
  let prisma: PrismaClient
  let testTenantId: string

  beforeAll(async () => {
    prisma = new PrismaClient()
    
    // Create a test tenant
    const testTenant = await prisma.tenant.create({
      data: {
        name: 'Test Store',
        domain: 'test.localhost',
        subdomain: 'test',
        settings: {
          currency: 'USD',
          timezone: 'UTC',
          locale: 'en-US'
        },
        status: 'ACTIVE'
      }
    })
    
    testTenantId = testTenant.id
  })

  afterAll(async () => {
    // Clean up test data
    if (testTenantId) {
      const migrations = new DatabaseMigrations(prisma)
      await migrations.cleanupTenantData(testTenantId)
    }
    await prisma.$disconnect()
  })

  it('should create and connect to database', async () => {
    const result = await prisma.$queryRaw`SELECT 1 as test`
    expect(result).toBeDefined()
  })

  it('should create tenant with proper schema', async () => {
    const tenant = await prisma.tenant.findUnique({
      where: { id: testTenantId }
    })
    
    expect(tenant).toBeDefined()
    expect(tenant?.name).toBe('Test Store')
    expect(tenant?.subdomain).toBe('test')
    expect(tenant?.status).toBe('ACTIVE')
  })

  it('should resolve tenant context from subdomain', async () => {
    const context = await resolveTenantContext('test', 'subdomain')
    
    expect(context).toBeDefined()
    expect(context?.tenantId).toBe(testTenantId)
    expect(context?.subdomain).toBe('test')
  })

  it('should create tenant-scoped prisma client', async () => {
    const context = await resolveTenantContext('test', 'subdomain')
    expect(context).toBeDefined()
    
    if (context) {
      const tenantPrisma = createTenantPrisma(context)
      
      // Create a product with tenant-scoped client
      const product = await tenantPrisma.product.create({
        data: {
          tenantId: testTenantId,
          sku: 'TEST-001',
          title: 'Test Product',
          description: 'A test product',
          price: 99.99,
          status: 'ACTIVE'
        }
      })
      
      expect(product.tenantId).toBe(testTenantId)
      expect(product.title).toBe('Test Product')
      
      // Verify tenant isolation - should only find products for this tenant
      const products = await tenantPrisma.product.findMany()
      expect(products).toHaveLength(1)
      expect(products[0].tenantId).toBe(testTenantId)
    }
  })

  it('should create tenant with defaults using migrations', async () => {
    const migrations = new DatabaseMigrations(prisma)
    
    const result = await migrations.createTenantWithDefaults({
      name: 'Migration Test Store',
      subdomain: 'migration-test',
      ownerEmail: 'owner@test.com',
      ownerName: 'Test Owner'
    })
    
    expect(result.tenant.name).toBe('Migration Test Store')
    expect(result.owner.email).toBe('owner@test.com')
    expect(result.wallet.currency).toBe('USD')
    
    // Clean up
    await migrations.cleanupTenantData(result.tenant.id)
  })
})