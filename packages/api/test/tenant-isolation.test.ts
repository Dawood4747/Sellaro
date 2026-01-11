import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { createTRPCMsw } from 'msw-trpc'
import { appRouter, createTRPCContext } from '../index'
import { prisma, DatabaseMigrations } from '@ecommerce/database'

describe('Tenant Isolation Middleware', () => {
  let testTenant1Id: string
  let testTenant2Id: string
  let migrations: DatabaseMigrations

  beforeAll(async () => {
    migrations = new DatabaseMigrations(prisma)
    
    // Create test tenants
    const tenant1 = await migrations.createTenantWithDefaults({
      name: 'Test Store 1',
      subdomain: 'test1',
      ownerEmail: 'owner1@test.com',
      ownerName: 'Owner 1'
    })
    
    const tenant2 = await migrations.createTenantWithDefaults({
      name: 'Test Store 2',
      subdomain: 'test2',
      ownerEmail: 'owner2@test.com',
      ownerName: 'Owner 2'
    })
    
    testTenant1Id = tenant1.tenant.id
    testTenant2Id = tenant2.tenant.id
  })

  afterAll(async () => {
    // Clean up test data
    await migrations.cleanupTenantData(testTenant1Id)
    await migrations.cleanupTenantData(testTenant2Id)
    await prisma.$disconnect()
  })

  it('should isolate tenant data in tRPC context', async () => {
    // Mock request with tenant1 subdomain
    const mockReq = {
      headers: { host: 'test1.localhost:3000' }
    } as any
    
    const mockRes = {} as any
    
    const ctx = await createTRPCContext({ req: mockReq, res: mockRes })
    
    expect(ctx.tenant).toBeDefined()
    expect(ctx.tenant?.tenantId).toBe(testTenant1Id)
    expect(ctx.tenant?.subdomain).toBe('test1')
    expect(ctx.prisma).toBeDefined()
  })

  it('should return null tenant for invalid subdomain', async () => {
    const mockReq = {
      headers: { host: 'invalid.localhost:3000' }
    } as any
    
    const mockRes = {} as any
    
    const ctx = await createTRPCContext({ req: mockReq, res: mockRes })
    
    expect(ctx.tenant).toBeNull()
    expect(ctx.prisma).toBeNull()
  })

  it('should enforce tenant isolation in procedures', async () => {
    // Create caller for tenant1
    const caller1 = appRouter.createCaller(await createTRPCContext({
      req: { headers: { host: 'test1.localhost:3000' } } as any,
      res: {} as any
    }))
    
    // Create caller for tenant2
    const caller2 = appRouter.createCaller(await createTRPCContext({
      req: { headers: { host: 'test2.localhost:3000' } } as any,
      res: {} as any
    }))
    
    // Create products for each tenant
    const product1 = await caller1.product.create({
      sku: 'TEST-001',
      title: 'Tenant 1 Product',
      description: 'Product for tenant 1',
      price: 99.99,
      status: 'ACTIVE'
    })
    
    const product2 = await caller2.product.create({
      sku: 'TEST-001', // Same SKU but different tenant
      title: 'Tenant 2 Product',
      description: 'Product for tenant 2',
      price: 149.99,
      status: 'ACTIVE'
    })
    
    // Verify tenant isolation
    const tenant1Products = await caller1.product.getAll({ limit: 10 })
    const tenant2Products = await caller2.product.getAll({ limit: 10 })
    
    expect(tenant1Products.products).toHaveLength(1)
    expect(tenant2Products.products).toHaveLength(1)
    
    expect(tenant1Products.products[0].title).toBe('Tenant 1 Product')
    expect(tenant2Products.products[0].title).toBe('Tenant 2 Product')
    
    // Verify tenant1 cannot access tenant2's product
    await expect(caller1.product.getById({ id: product2.id }))
      .rejects.toThrow('Product not found')
    
    // Verify tenant2 cannot access tenant1's product
    await expect(caller2.product.getById({ id: product1.id }))
      .rejects.toThrow('Product not found')
  })

  it('should handle tenant context in stats endpoint', async () => {
    const caller1 = appRouter.createCaller(await createTRPCContext({
      req: { headers: { host: 'test1.localhost:3000' } } as any,
      res: {} as any
    }))
    
    const stats = await caller1.tenant.getStats()
    
    expect(stats).toBeDefined()
    expect(typeof stats.products).toBe('number')
    expect(typeof stats.orders).toBe('number')
    expect(typeof stats.users).toBe('number')
    expect(typeof stats.revenue).toBe('number')
  })

  it('should reject requests without tenant context', async () => {
    const caller = appRouter.createCaller(await createTRPCContext({
      req: { headers: { host: 'localhost:3000' } } as any, // No subdomain
      res: {} as any
    }))
    
    await expect(caller.tenant.getCurrent())
      .rejects.toThrow('Tenant context is required')
    
    await expect(caller.product.getAll({ limit: 10 }))
      .rejects.toThrow('Tenant context is required')
  })
})