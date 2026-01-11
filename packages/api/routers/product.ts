import { z } from 'zod'
import { router, tenantProcedure, publicProcedure } from '../lib/trpc'
import { TRPCError } from '@trpc/server'
import { algoliaService } from '../lib/algolia'
import { aiService } from '../lib/ai'

/**
 * Product management router with tenant isolation
 */
export const productRouter = router({
  /**
   * Get all products for current tenant
   */
  getAll: tenantProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(20),
        offset: z.number().min(0).default(0),
        status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
        search: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any = {}
      
      if (input.status) {
        where.status = input.status
      }
      
      if (input.search) {
        where.OR = [
          { title: { contains: input.search, mode: 'insensitive' } },
          { description: { contains: input.search, mode: 'insensitive' } },
          { sku: { contains: input.search, mode: 'insensitive' } },
        ]
      }

      const [products, total] = await Promise.all([
        ctx.prisma.product.findMany({
          where,
          take: input.limit,
          skip: input.offset,
          include: {
            images: {
              orderBy: { position: 'asc' },
              take: 1,
            },
            categories: {
              include: {
                category: {
                  select: { id: true, name: true, slug: true },
                },
              },
            },
            variants: {
              select: { id: true, title: true, price: true },
            },
            inventory: {
              select: { quantity: true, reservedQuantity: true },
            },
          },
          orderBy: { updatedAt: 'desc' },
        }),
        ctx.prisma.product.count({ where }),
      ])

      return {
        products: products.map((product) => ({
          ...product,
          categories: product.categories.map((pc) => pc.category),
          totalInventory: product.inventory.reduce(
            (sum, inv) => sum + inv.quantity - inv.reservedQuantity,
            0
          ),
        })),
        total,
        hasMore: input.offset + input.limit < total,
      }
    }),

  /**
   * Get single product by ID
   */
  getById: tenantProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const product = await ctx.prisma.product.findUnique({
        where: { id: input.id },
        include: {
          images: { orderBy: { position: 'asc' } },
          categories: {
            include: {
              category: true,
            },
          },
          variants: {
            include: {
              inventory: true,
            },
          },
          inventory: true,
        },
      })

      if (!product) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Product not found',
        })
      }

      return {
        ...product,
        categories: product.categories.map((pc) => pc.category),
      }
    }),

  /**
   * Create new product
   */
  create: tenantProcedure
    .input(
      z.object({
        sku: z.string().min(1).max(100),
        title: z.string().min(1).max(200),
        description: z.string().optional(),
        shortDescription: z.string().optional(),
        price: z.number().positive(),
        compareAtPrice: z.number().positive().optional(),
        cost: z.number().positive().optional(),
        weight: z.number().positive().optional(),
        status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('DRAFT'),
        categoryIds: z.array(z.string()).optional(),
        images: z.array(
          z.object({
            url: z.string().url(),
            altText: z.string().optional(),
            position: z.number().default(0),
          })
        ).optional(),
        variants: z.array(
          z.object({
            sku: z.string().min(1),
            title: z.string().min(1),
            price: z.number().positive().optional(),
            compareAtPrice: z.number().positive().optional(),
            attributes: z.record(z.any()),
          })
        ).optional(),
        initialInventory: z.number().min(0).default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Check if SKU already exists for this tenant
      const existingProduct = await ctx.prisma.product.findUnique({
        where: {
          tenantId_sku: {
            tenantId: ctx.tenant.tenantId,
            sku: input.sku,
          },
        },
      })

      if (existingProduct) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'Product with this SKU already exists',
        })
      }

      const result = await ctx.prisma.$transaction(async (tx) => {
        // Create product
        const product = await tx.product.create({
          data: {
            tenantId: ctx.tenant.tenantId,
            sku: input.sku,
            title: input.title,
            description: input.description,
            shortDescription: input.shortDescription,
            price: input.price,
            compareAtPrice: input.compareAtPrice,
            cost: input.cost,
            weight: input.weight,
            status: input.status,
          },
        })

        // Add images if provided
        if (input.images && input.images.length > 0) {
          await tx.productImage.createMany({
            data: input.images.map((img, index) => ({
              productId: product.id,
              url: img.url,
              altText: img.altText,
              position: img.position || index,
            })),
          })
        }

        // Link to categories if provided
        if (input.categoryIds && input.categoryIds.length > 0) {
          await tx.productCategory.createMany({
            data: input.categoryIds.map((categoryId) => ({
              productId: product.id,
              categoryId,
            })),
          })
        }

        // Create variants if provided
        if (input.variants && input.variants.length > 0) {
          for (const variant of input.variants) {
            await tx.productVariant.create({
              data: {
                productId: product.id,
                sku: variant.sku,
                title: variant.title,
                price: variant.price,
                compareAtPrice: variant.compareAtPrice,
                attributes: JSON.stringify(variant.attributes),
              },
            })
          }
        }

        // Create initial inventory
        if (input.initialInventory > 0) {
          await tx.inventoryItem.create({
            data: {
              productId: product.id,
              quantity: input.initialInventory,
              location: 'Default',
            },
          })
        }

        return product
      })

      // Index the product in Algolia if it's active
      if (result.status === 'ACTIVE') {
        try {
          const productWithRelations = await ctx.prisma.product.findUnique({
            where: { id: result.id },
            include: {
              variants: true,
              categories: {
                include: { category: true },
              },
              images: true,
            },
          })
          
          if (productWithRelations) {
            const productForIndexing = {
              ...productWithRelations,
              categories: productWithRelations.categories.map(pc => pc.category),
            }
            await algoliaService.indexProduct(productForIndexing)
          }
        } catch (error) {
          console.error('Failed to index product in Algolia:', error)
          // Don't fail the product creation if indexing fails
        }
      }

      return result
    }),

  /**
   * Update product
   */
  update: tenantProcedure
    .input(
      z.object({
        id: z.string(),
        sku: z.string().min(1).max(100).optional(),
        title: z.string().min(1).max(200).optional(),
        description: z.string().optional(),
        shortDescription: z.string().optional(),
        price: z.number().positive().optional(),
        compareAtPrice: z.number().positive().optional(),
        cost: z.number().positive().optional(),
        weight: z.number().positive().optional(),
        status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...updateData } = input

      // Check if product exists
      const existingProduct = await ctx.prisma.product.findUnique({
        where: { id },
      })

      if (!existingProduct) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Product not found',
        })
      }

      // If updating SKU, check for conflicts
      if (input.sku && input.sku !== existingProduct.sku) {
        const skuConflict = await ctx.prisma.product.findUnique({
          where: {
            tenantId_sku: {
              tenantId: ctx.tenant.tenantId,
              sku: input.sku,
            },
          },
        })

        if (skuConflict) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'Product with this SKU already exists',
          })
        }
      }

      const updatedProduct = await ctx.prisma.product.update({
        where: { id },
        data: {
          ...updateData,
          updatedAt: new Date(),
        },
        include: {
          images: { orderBy: { position: 'asc' } },
          categories: {
            include: { category: true },
          },
          variants: true,
        },
      })

      // Update Algolia index
      try {
        if (updatedProduct.status === 'ACTIVE') {
          const productForIndexing = {
            ...updatedProduct,
            categories: updatedProduct.categories.map(pc => pc.category),
          }
          await algoliaService.indexProduct(productForIndexing)
        } else {
          // Remove from index if product is no longer active
          await algoliaService.removeProduct(updatedProduct.id)
        }
      } catch (error) {
        console.error('Failed to update product in Algolia:', error)
        // Don't fail the product update if indexing fails
      }

      return updatedProduct
    }),

  /**
   * Delete product
   */
  delete: tenantProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Check if product exists
      const existingProduct = await ctx.prisma.product.findUnique({
        where: { id: input.id },
      })

      if (!existingProduct) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Product not found',
        })
      }

      // Delete product and related data
      await ctx.prisma.$transaction(async (tx) => {
        // Delete related data first
        await tx.productImage.deleteMany({ where: { productId: input.id } })
        await tx.productCategory.deleteMany({ where: { productId: input.id } })
        await tx.inventoryItem.deleteMany({ where: { productId: input.id } })
        await tx.productVariant.deleteMany({ where: { productId: input.id } })
        
        // Finally delete the product
        await tx.product.delete({ where: { id: input.id } })
      })

      // Remove from Algolia index
      try {
        await algoliaService.removeProduct(input.id)
      } catch (error) {
        console.error('Failed to remove product from Algolia:', error)
        // Don't fail the product deletion if index removal fails
      }

      return { success: true }
    }),

  /**
   * Get all categories for current tenant
   */
  getCategories: tenantProcedure
    .query(async ({ ctx }) => {
      const categories = await ctx.prisma.category.findMany({
        where: {
          tenantId: ctx.tenant.tenantId,
        },
        orderBy: [
          { position: 'asc' },
          { name: 'asc' },
        ],
        include: {
          parent: {
            select: { id: true, name: true, slug: true },
          },
          children: {
            select: { id: true, name: true, slug: true },
            orderBy: { position: 'asc' },
          },
          _count: {
            select: { products: true },
          },
        },
      })

      return categories.map((category) => ({
        ...category,
        productCount: category._count.products,
      }))
    }),

  /**
   * Generate AI-powered product description
   */
  generateDescription: publicProcedure
    .input(
      z.object({
        title: z.string().min(1, 'Title is required'),
        category: z.string().optional(),
        features: z.string().optional(),
        targetAudience: z.string().optional(),
        brand: z.string().optional(),
        price: z.number().positive().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const aiInput = {
          title: input.title,
          category: input.category,
          features: input.features ? input.features.split('\n').filter(Boolean) : undefined,
          targetAudience: input.targetAudience,
          brand: input.brand,
          price: input.price,
        }
        const description = await aiService.generateProductDescription(aiInput)
        const shortDescription = await aiService.generateShortDescription(aiInput)
        return { description, shortDescription }
      } catch (error) {
        console.error('AI description generation failed:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to generate product description',
        })
      }
    }),

  /**
   * Generate AI-powered short description
   */
  generateShortDescription: publicProcedure
    .input(
      z.object({
        title: z.string().min(1, 'Title is required'),
        category: z.string().optional(),
        features: z.string().optional(),
        targetAudience: z.string().optional(),
        brand: z.string().optional(),
        price: z.number().positive().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const aiInput = {
          title: input.title,
          category: input.category,
          features: input.features ? input.features.split('\n').filter(Boolean) : undefined,
          targetAudience: input.targetAudience,
          brand: input.brand,
          price: input.price,
        }
        const shortDescription = await aiService.generateShortDescription(aiInput)
        return { shortDescription }
      } catch (error) {
        console.error('AI short description generation failed:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to generate short description',
        })
      }
    }),

  /**
   * Generate SEO-optimized content
   */
  generateSEO: publicProcedure
    .input(
      z.object({
        title: z.string().min(1, 'Title is required'),
        category: z.string().optional(),
        features: z.string().optional(),
        targetAudience: z.string().optional(),
        brand: z.string().optional(),
        price: z.number().positive().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const aiInput = {
          title: input.title,
          category: input.category,
          features: input.features ? input.features.split('\n').filter(Boolean) : undefined,
          targetAudience: input.targetAudience,
          brand: input.brand,
          price: input.price,
        }
        
        const [metaTitle, metaDescription, metaKeywords] = await Promise.all([
          aiService.generateSEOTitle(aiInput),
          aiService.generateSEODescription(aiInput),
          aiService.generateTags(aiInput),
        ])
        
        return {
          metaTitle,
          metaDescription,
          metaKeywords: metaKeywords.join(', '),
        }
      } catch (error) {
        console.error('AI SEO generation failed:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to generate SEO content',
        })
      }
    }),

  /**
   * Generate all AI content at once
   */
  generateAllAIContent: publicProcedure
    .input(
      z.object({
        title: z.string().min(1, 'Title is required'),
        category: z.string().optional(),
        features: z.string().optional(),
        targetAudience: z.string().optional(),
        brand: z.string().optional(),
        price: z.number().positive().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const aiInput = {
          title: input.title,
          category: input.category,
          features: input.features ? input.features.split('\n').filter(Boolean) : undefined,
          targetAudience: input.targetAudience,
          brand: input.brand,
          price: input.price,
        }
        
        const [description, shortDescription, metaTitle, metaDescription, metaKeywords] = await Promise.all([
          aiService.generateProductDescription(aiInput),
          aiService.generateShortDescription(aiInput),
          aiService.generateSEOTitle(aiInput),
          aiService.generateSEODescription(aiInput),
          aiService.generateTags(aiInput),
        ])
        
        return {
          description,
          shortDescription,
          metaTitle,
          metaDescription,
          metaKeywords: metaKeywords.join(', '),
        }
      } catch (error) {
        console.error('AI content generation failed:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to generate AI content',
        })
      }
    }),
})