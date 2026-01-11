import { PrismaClient } from '@prisma/client'

/**
 * Database migration utilities for multi-tenant setup
 */
export class DatabaseMigrations {
  constructor(private prisma: PrismaClient) {}

  /**
   * Initialize database with required extensions and functions
   */
  async initializeDatabase() {
    // Enable UUID extension
    await this.prisma.$executeRaw`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`
    
    // Enable full-text search extension
    await this.prisma.$executeRaw`CREATE EXTENSION IF NOT EXISTS "pg_trgm";`
    
    // Create indexes for better performance
    await this.createPerformanceIndexes()
    
    // Set up row-level security policies
    await this.setupRowLevelSecurity()
  }

  /**
   * Create performance indexes for common queries
   */
  private async createPerformanceIndexes() {
    const indexes = [
      // Tenant-based indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_tenant_status ON products(tenant_id, status);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_tenant_created ON orders(tenant_id, created_at DESC);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_tenant_email ON users(tenant_id, email);',
      
      // Search indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_search ON products USING gin(to_tsvector(\'english\', title || \' \' || COALESCE(description, \'\')));',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_sku ON products(sku);',
      
      // Performance indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_order_items_product ON order_items(product_id);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_inventory_product ON inventory_items(product_id);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_promotions_tenant_dates ON promotions(tenant_id, starts_at, ends_at);',
      
      // Marketplace indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_marketplace_listings_status ON marketplace_listings(status, featured);',
      
      // Wallet and transaction indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_wallet_transactions_wallet ON wallet_transactions(wallet_id, created_at DESC);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_wallets_tenant_currency ON wallets(tenant_id, currency);'
    ]

    for (const indexQuery of indexes) {
      try {
        await this.prisma.$executeRawUnsafe(indexQuery)
      } catch (error) {
        console.warn(`Index creation warning: ${error}`)
      }
    }
  }

  /**
   * Set up row-level security policies for tenant isolation
   */
  private async setupRowLevelSecurity() {
    // Enable RLS on tenant-scoped tables
    const tables = [
      'products', 'orders', 'users', 'promotions', 'integrations',
      'wallets', 'micro_loans', 'marketplace_listings', 'mobile_apps',
      'kyc_verifications', 'loyalty_programs', 'referral_programs',
      'influencer_collabs', 'growth_scores', 'ai_playbooks', 
      'achievements', 'ai_agents'
    ]

    for (const table of tables) {
      try {
        // Enable RLS
        await this.prisma.$executeRawUnsafe(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`)
        
        // Create policy for tenant isolation
        await this.prisma.$executeRawUnsafe(`
          CREATE POLICY IF NOT EXISTS ${table}_tenant_isolation ON ${table}
          FOR ALL
          USING (tenant_id = current_setting('app.current_tenant_id', true)::text);
        `)
      } catch (error) {
        console.warn(`RLS setup warning for ${table}: ${error}`)
      }
    }
  }

  /**
   * Create a new tenant with default data
   */
  async createTenantWithDefaults(tenantData: {
    name: string
    subdomain: string
    domain?: string
    ownerEmail: string
    ownerName: string
  }) {
    return this.prisma.$transaction(async (tx) => {
      // Create tenant
      const tenant = await tx.tenant.create({
        data: {
          name: tenantData.name,
          subdomain: tenantData.subdomain,
          domain: tenantData.domain || `${tenantData.subdomain}.localhost`,
          settings: JSON.stringify({
            currency: 'USD',
            timezone: 'America/New_York',
            locale: 'en-US',
            theme: {
              primaryColor: '#3b82f6',
              secondaryColor: '#64748b',
              fontFamily: 'Inter'
            },
            features: {
              aiAgents: true,
              fintech: true,
              marketplace: false,
              mobileApp: false
            }
          }),
          status: 'TRIAL'
        }
      })

      // Create owner user
      const owner = await tx.user.create({
        data: {
          tenantId: tenant.id,
          email: tenantData.ownerEmail,
          name: tenantData.ownerName,
          role: 'OWNER',
          status: 'ACTIVE'
        }
      })

      // Create default categories
      const categories = await tx.category.createMany({
        data: [
          {
            tenantId: tenant.id,
            name: 'General',
            slug: 'general',
            description: 'General products'
          },
          {
            tenantId: tenant.id,
            name: 'Featured',
            slug: 'featured',
            description: 'Featured products'
          }
        ]
      })

      // Create default wallet
      const wallet = await tx.wallet.create({
        data: {
          tenantId: tenant.id,
          currency: 'USD',
          balance: 0,
          availableBalance: 0,
          status: 'ACTIVE'
        }
      })

      return {
        tenant,
        owner,
        wallet
      }
    })
  }

  /**
   * Clean up tenant data (for testing or tenant deletion)
   */
  async cleanupTenantData(tenantId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Delete basic tenant data for now - we can expand this later
      await tx.product.deleteMany({ where: { tenantId } })
      await tx.category.deleteMany({ where: { tenantId } })
      await tx.user.deleteMany({ where: { tenantId } })
      await tx.tenant.delete({ where: { id: tenantId } })
    })
  }
}