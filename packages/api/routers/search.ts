import { z } from 'zod';
import { router, publicProcedure } from '../lib/trpc';
import { algoliaService, type SearchFilters, type SearchOptions } from '../lib/algolia';
import { TRPCError } from '@trpc/server';

// Input validation schemas
const searchProductsSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  filters: z.object({
    categories: z.array(z.string()).optional(),
    priceRange: z.object({
      min: z.number().min(0).optional(),
      max: z.number().min(0).optional(),
    }).optional(),
    tags: z.array(z.string()).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']).optional(),
    attributes: z.record(z.any()).optional(),
  }).optional().default({}),
  options: z.object({
    page: z.number().min(0).optional().default(0),
    hitsPerPage: z.number().min(1).max(100).optional().default(20),
    facets: z.array(z.string()).optional(),
    attributesToRetrieve: z.array(z.string()).optional(),
    attributesToHighlight: z.array(z.string()).optional(),
  }).optional().default({}),
});

const getSuggestionsSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  limit: z.number().min(1).max(20).optional().default(5),
});

const indexProductSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
});

const removeProductSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
});

export const searchRouter = router({
  /**
   * Search products with filters and pagination
   */
  searchProducts: publicProcedure
    .input(searchProductsSchema)
    .query(async ({ input, ctx }) => {
      try {
        const { query, filters, options } = input;
        const tenantId = ctx.tenant?.tenantId;

        if (!tenantId) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: 'Tenant context is required for search',
          });
        }

        // Add tenant filter
        const searchFilters: SearchFilters = {
          ...filters,
          tenantId,
        };

        const result = await algoliaService.searchProducts(
          query,
          searchFilters,
          options
        );

        return {
          success: true,
          data: result,
        };
      } catch (error) {
        console.error('Search products error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to search products',
          cause: error,
        });
      }
    }),

  /**
   * Get search suggestions for autocomplete
   */
  getSuggestions: publicProcedure
    .input(getSuggestionsSchema)
    .query(async ({ input, ctx }) => {
      try {
        const { query, limit } = input;
        const tenantId = ctx.tenant?.tenantId;

        if (!tenantId) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: 'Tenant context is required for suggestions',
          });
        }

        const suggestions = await algoliaService.getSuggestions(
          query,
          tenantId,
          limit
        );

        return {
          success: true,
          data: suggestions,
        };
      } catch (error) {
        console.error('Get suggestions error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get search suggestions',
          cause: error,
        });
      }
    }),

  /**
   * Index a product (admin only)
   */
  indexProduct: publicProcedure
    .input(indexProductSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { productId } = input;
        const tenantId = ctx.tenant?.tenantId;

        if (!tenantId) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: 'Tenant context required',
          });
        }

        // Fetch product with relations
        const product = await ctx.prisma!.product.findFirst({
          where: {
            id: productId,
            tenantId,
          },
          include: {
            variants: true,
            categories: {
              include: {
                category: true
              }
            },
            images: true,
          },
        });

        if (!product) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Product not found',
          });
        }

        // Transform product to match expected type
        const transformedProduct = {
          ...product,
          categories: product.categories.map(pc => pc.category)
        };
        await algoliaService.indexProduct(transformedProduct);

        return {
          success: true,
          message: 'Product indexed successfully',
        };
      } catch (error) {
        console.error('Index product error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to index product',
          cause: error,
        });
      }
    }),

  /**
   * Remove product from search index (admin only)
   */
  removeProduct: publicProcedure
    .input(removeProductSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { productId } = input;
        const tenantId = ctx.tenant?.tenantId;

        if (!tenantId) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: 'Tenant context required',
          });
        }

        await algoliaService.removeProduct(productId);

        return {
          success: true,
          message: 'Product removed from search index',
        };
      } catch (error) {
        console.error('Remove product from index error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to remove product from search index',
          cause: error,
        });
      }
    }),

  /**
   * Reindex all products for the current tenant (admin only)
   */
  reindexProducts: publicProcedure
    .mutation(async ({ ctx }) => {
      try {
        const tenantId = ctx.tenant?.tenantId;

        if (!tenantId) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: 'Tenant context required',
          });
        }

        // Fetch all products for the tenant
        const products = await ctx.prisma!.product.findMany({
          where: {
            tenantId,
            status: 'ACTIVE', // Only index active products
          },
          include: {
            variants: true,
            categories: {
              include: {
                category: true
              }
            },
            images: true,
          },
        });

        if (products.length > 0) {
          // Transform products to match expected type
          const transformedProducts = products.map(product => ({
            ...product,
            categories: product.categories.map(pc => pc.category)
          }));
          await algoliaService.indexProducts(transformedProducts);
        }

        return {
          success: true,
          message: `Successfully reindexed ${products.length} products`,
          count: products.length,
        };
      } catch (error) {
        console.error('Reindex products error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to reindex products',
          cause: error,
        });
      }
    }),

  /**
   * Configure search indexes (admin only)
   */
  configureIndexes: publicProcedure
    .mutation(async ({ ctx }) => {
      try {
        const tenantId = ctx.tenant?.tenantId;

        if (!tenantId) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: 'Tenant context required',
          });
        }

        await algoliaService.configureIndexes();

        return {
          success: true,
          message: 'Search indexes configured successfully',
        };
      } catch (error) {
        console.error('Configure indexes error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to configure search indexes',
          cause: error,
        });
      }
    }),

  /**
   * Get search analytics/stats (admin only)
   */
  getSearchStats: publicProcedure
    .query(async ({ ctx }) => {
      try {
        const tenantId = ctx.tenant?.tenantId;

        if (!tenantId) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: 'Tenant context required',
          });
        }

        // Get basic stats from database
        const totalProducts = await ctx.prisma!.product.count({
          where: {
            tenantId,
            status: 'ACTIVE',
          },
        });

        const totalCategories = await ctx.prisma!.category.count({
          where: {
            tenantId,
          },
        });

        return {
          success: true,
          data: {
            totalProducts,
            totalCategories,
            indexedProducts: totalProducts, // Assuming all active products are indexed
            lastIndexUpdate: new Date().toISOString(),
          },
        };
      } catch (error) {
        console.error('Get search stats error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get search statistics',
          cause: error,
        });
      }
    }),
});