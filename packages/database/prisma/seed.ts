import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Default demo password hash for user demo@example.com (password: demo1234)
const DEMO_PASSWORD_HASH = '$2a$10$8vou/3VZ6zF4UD.q1L0YT.dy2MMRfPGn2QR4cA9CEJFKfIxj9OmUa'

async function main() {
  console.log('🌱 Seeding database...')

  // Create demo tenant
  const demoTenant = await prisma.tenant.upsert({
    where: { subdomain: 'demo' },
    update: {},
    create: {
      name: 'Demo Store',
      domain: 'demo.localhost',
      subdomain: 'demo',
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
          marketplace: true,
          mobileApp: true
        }
      }),
      status: 'ACTIVE'
    }
  })

  // Create demo user
  const demoUser = await prisma.user.upsert({
    where: { 
      tenantId_email: {
        tenantId: demoTenant.id,
        email: 'demo@example.com'
      }
    },
    update: { password: DEMO_PASSWORD_HASH },
    create: {
      tenantId: demoTenant.id,
      email: 'demo@example.com',
      name: 'Demo User',
      role: 'OWNER',
      status: 'ACTIVE',
      password: DEMO_PASSWORD_HASH
    }
  })

  // Create demo categories
  const electronicsCategory = await prisma.category.upsert({
    where: {
      tenantId_slug: {
        tenantId: demoTenant.id,
        slug: 'electronics'
      }
    },
    update: {},
    create: {
      tenantId: demoTenant.id,
      name: 'Electronics',
      slug: 'electronics',
      description: 'Electronic devices and accessories'
    }
  })

  const clothingCategory = await prisma.category.upsert({
    where: {
      tenantId_slug: {
        tenantId: demoTenant.id,
        slug: 'clothing'
      }
    },
    update: {},
    create: {
      tenantId: demoTenant.id,
      name: 'Clothing',
      slug: 'clothing',
      description: 'Fashion and apparel'
    }
  })

  // Create demo products
  const product1 = await prisma.product.upsert({
    where: {
      tenantId_sku: {
        tenantId: demoTenant.id,
        sku: 'DEMO-001'
      }
    },
    update: {},
    create: {
      tenantId: demoTenant.id,
      sku: 'DEMO-001',
      title: 'Wireless Bluetooth Headphones',
      description: 'High-quality wireless headphones with noise cancellation and 30-hour battery life.',
      shortDescription: 'Premium wireless headphones with exceptional sound quality.',
      seoTitle: 'Best Wireless Bluetooth Headphones - Premium Audio Experience',
      seoDescription: 'Experience premium audio with our wireless Bluetooth headphones featuring noise cancellation and long battery life.',
      metaKeywords: JSON.stringify(['wireless headphones', 'bluetooth', 'noise cancellation', 'premium audio']),
      price: 199.99,
      compareAtPrice: 249.99,
      cost: 120.00,
      weight: 0.5,
      status: 'ACTIVE',
      aiGenerated: JSON.stringify({
        description: true,
        seoTitle: true,
        seoDescription: true,
        keywords: true,
        lastGenerated: new Date()
      })
    }
  })

  const product2 = await prisma.product.upsert({
    where: {
      tenantId_sku: {
        tenantId: demoTenant.id,
        sku: 'DEMO-002'
      }
    },
    update: {},
    create: {
      tenantId: demoTenant.id,
      sku: 'DEMO-002',
      title: 'Organic Cotton T-Shirt',
      description: 'Comfortable and sustainable organic cotton t-shirt available in multiple colors and sizes.',
      shortDescription: 'Eco-friendly organic cotton t-shirt.',
      seoTitle: 'Organic Cotton T-Shirt - Sustainable Fashion',
      seoDescription: 'Shop our comfortable organic cotton t-shirts made from sustainable materials.',
      metaKeywords: JSON.stringify(['organic cotton', 't-shirt', 'sustainable fashion', 'eco-friendly']),
      price: 29.99,
      compareAtPrice: 39.99,
      cost: 15.00,
      weight: 0.2,
      status: 'ACTIVE',
      aiGenerated: JSON.stringify({
        description: true,
        seoTitle: true,
        seoDescription: true,
        keywords: true,
        lastGenerated: new Date()
      })
    }
  })

  // Link products to categories
  // await prisma.productCategory.createMany({
  //   data: [
  //     { productId: product1.id, categoryId: electronicsCategory.id },
  //     { productId: product2.id, categoryId: clothingCategory.id }
  //   ]
  // })
  await prisma.productCategory.upsert({
    where: { productId_categoryId: { productId: product1.id, categoryId: electronicsCategory.id } },
    update: {},
    create: { productId: product1.id, categoryId: electronicsCategory.id }
  })
  await prisma.productCategory.upsert({
    where: { productId_categoryId: { productId: product2.id, categoryId: clothingCategory.id } },
    update: {},
    create: { productId: product2.id, categoryId: clothingCategory.id }
  })

  // Create product variants (idempotent)
  // await prisma.productVariant.createMany({
  //   data: [
  //     {
  //       productId: product2.id,
  //       sku: 'DEMO-002-S-BLACK',
  //       title: 'Small - Black',
  //       attributes: JSON.stringify({ size: 'S', color: 'Black' })
  //     },
  //     {
  //       productId: product2.id,
  //       sku: 'DEMO-002-M-BLACK',
  //       title: 'Medium - Black',
  //       attributes: JSON.stringify({ size: 'M', color: 'Black' })
  //     },
  //     {
  //       productId: product2.id,
  //       sku: 'DEMO-002-L-BLACK',
  //       title: 'Large - Black',
  //       attributes: JSON.stringify({ size: 'L', color: 'Black' })
  //     }
  //   ]
  // })
  await prisma.productVariant.upsert({
    where: { productId_sku: { productId: product2.id, sku: 'DEMO-002-S-BLACK' } },
    update: { title: 'Small - Black', attributes: JSON.stringify({ size: 'S', color: 'Black' }) },
    create: { productId: product2.id, sku: 'DEMO-002-S-BLACK', title: 'Small - Black', attributes: JSON.stringify({ size: 'S', color: 'Black' }) }
  })
  await prisma.productVariant.upsert({
    where: { productId_sku: { productId: product2.id, sku: 'DEMO-002-M-BLACK' } },
    update: { title: 'Medium - Black', attributes: JSON.stringify({ size: 'M', color: 'Black' }) },
    create: { productId: product2.id, sku: 'DEMO-002-M-BLACK', title: 'Medium - Black', attributes: JSON.stringify({ size: 'M', color: 'Black' }) }
  })
  await prisma.productVariant.upsert({
    where: { productId_sku: { productId: product2.id, sku: 'DEMO-002-L-BLACK' } },
    update: { title: 'Large - Black', attributes: JSON.stringify({ size: 'L', color: 'Black' }) },
    create: { productId: product2.id, sku: 'DEMO-002-L-BLACK', title: 'Large - Black', attributes: JSON.stringify({ size: 'L', color: 'Black' }) }
  })

  // Create inventory items (idempotent): clear and recreate for demo products
  await prisma.inventoryItem.deleteMany({ where: { productId: { in: [product1.id, product2.id] } } })
  await prisma.inventoryItem.createMany({
    data: [
      { productId: product1.id, quantity: 50, location: 'Warehouse A' },
      { productId: product2.id, quantity: 100, location: 'Warehouse A' }
    ]
  })

  // Create demo wallet
  await prisma.wallet.upsert({
    where: {
      tenantId_currency: {
        tenantId: demoTenant.id,
        currency: 'USD'
      }
    },
    update: {},
    create: {
      tenantId: demoTenant.id,
      currency: 'USD',
      balance: 1000.00,
      availableBalance: 1000.00,
      status: 'ACTIVE'
    }
  })

  console.log('✅ Database seeded successfully!')
  console.log(`Demo tenant: ${demoTenant.name} (${demoTenant.subdomain})`)
  console.log(`Demo user: ${demoUser.email}`)
  console.log(`Products created: ${product1.title}, ${product2.title}`)
  console.log('Demo login: email="demo@example.com", password="demo1234", tenant="demo"')
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })