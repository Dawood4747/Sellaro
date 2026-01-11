import { describe, it, expect, beforeEach, vi } from 'vitest';
import { appRouter } from '../index';
import { prismaMock } from './setup';
import { algoliaService } from '../lib/algolia';

// Mock Algolia service
vi.mock('../lib/algolia', () => ({
  algoliaService: {
    searchProducts: vi.fn(),
    getSuggestions: vi.fn(),
    indexProduct: vi.fn(),
    removeProduct: vi.fn(),
    indexProducts: vi.fn(),
    configureIndexes: vi.fn(),
  },
}));

const mockAlgoliaService = vi.mocked(algoliaService);

describe('Search Router', () => {
  const mockTenant = {
    id: 'tenant-1',
    tenantId: 'tenant-1',
    name: 'Test Tenant',
    domain: 'test.example.com',
    subdomain: 'test',
    status: 'ACTIVE' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockContext = {
    tenant: mockTenant,
    db: prismaMock,
    prisma: prismaMock,
  };

  const caller = appRouter.createCaller(mockContext);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('searchProducts', () => {
    it('should search products successfully', async () => {
      const mockSearchResult = {
        hits: [
          {
            objectID: 'product-1',
            tenantId: 'tenant-1',
            sku: 'TEST-001',
            title: 'Test Product',
            description: 'A test product',
            price: 29.99,
            categories: ['Electronics'],
            tags: ['test'],
            status: 'ACTIVE',
            images: ['https://example.com/image.jpg'],
            variants: [],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ],
        nbHits: 1,
        page: 0,
        nbPages: 1,
        hitsPerPage: 20,
        processingTimeMS: 5,
      };

      mockAlgoliaService.searchProducts.mockResolvedValue(mockSearchResult);

      const result = await caller.search.searchProducts({
        query: 'test',
        filters: {},
        options: {},
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockSearchResult);
      expect(mockAlgoliaService.searchProducts).toHaveBeenCalledWith(
        'test',
        { tenantId: 'tenant-1' },
        {}
      );
    });

    it('should apply filters correctly', async () => {
      const mockSearchResult = {
        hits: [],
        nbHits: 0,
        page: 0,
        nbPages: 0,
        hitsPerPage: 20,
        processingTimeMS: 2,
      };

      mockAlgoliaService.searchProducts.mockResolvedValue(mockSearchResult);

      const filters = {
        categories: ['Electronics'],
        priceRange: { min: 10, max: 100 },
        tags: ['featured'],
        status: 'ACTIVE' as const,
      };

      await caller.search.searchProducts({
        query: 'laptop',
        filters,
        options: { page: 1, hitsPerPage: 10 },
      });

      expect(mockAlgoliaService.searchProducts).toHaveBeenCalledWith(
        'laptop',
        { ...filters, tenantId: 'tenant-1' },
        { page: 1, hitsPerPage: 10 }
      );
    });

    it('should throw error when tenant context is missing', async () => {
      const callerWithoutTenant = appRouter.createCaller({
        tenant: null,
        db: prismaMock,
        prisma: prismaMock,
      });

      await expect(
        callerWithoutTenant.search.searchProducts({
          query: 'test',
        })
      ).rejects.toThrow('Tenant context is required for search');
    });
  });

  describe('getSuggestions', () => {
    it('should get search suggestions successfully', async () => {
      const mockSuggestions = ['Test Product', 'Test Item', 'Testing Kit'];
      mockAlgoliaService.getSuggestions.mockResolvedValue(mockSuggestions);

      const result = await caller.search.getSuggestions({
        query: 'test',
        limit: 5,
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockSuggestions);
      expect(mockAlgoliaService.getSuggestions).toHaveBeenCalledWith(
        'test',
        'tenant-1',
        5
      );
    });

    it('should use default limit when not provided', async () => {
      const mockSuggestions = ['Test Product'];
      mockAlgoliaService.getSuggestions.mockResolvedValue(mockSuggestions);

      await caller.search.getSuggestions({
        query: 'test',
      });

      expect(mockAlgoliaService.getSuggestions).toHaveBeenCalledWith(
        'test',
        'tenant-1',
        5
      );
    });
  });

  describe('indexProduct', () => {
    it('should index product successfully', async () => {
      const mockProduct = {
        id: 'product-1',
        tenantId: 'tenant-1',
        sku: 'TEST-001',
        title: 'Test Product',
        description: 'A test product',
        price: 29.99,
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
        variants: [],
        categories: [],
        images: [],
      };

      prismaMock.product.findFirst.mockResolvedValue(mockProduct);
      mockAlgoliaService.indexProduct.mockResolvedValue(undefined);

      const result = await caller.search.indexProduct({
        productId: 'product-1',
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('Product indexed successfully');
      expect(prismaMock.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'product-1',
          tenantId: 'tenant-1',
        },
        include: {
          variants: true,
          categories: true,
          images: true,
        },
      });
      expect(mockAlgoliaService.indexProduct).toHaveBeenCalledWith(mockProduct);
    });

    it('should throw error when product not found', async () => {
      prismaMock.product.findFirst.mockResolvedValue(null);

      await expect(
        caller.search.indexProduct({
          productId: 'non-existent',
        })
      ).rejects.toThrow('Product not found');
    });
  });

  describe('removeProduct', () => {
    it('should remove product from index successfully', async () => {
      mockAlgoliaService.removeProduct.mockResolvedValue(undefined);

      const result = await caller.search.removeProduct({
        productId: 'product-1',
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('Product removed from search index');
      expect(mockAlgoliaService.removeProduct).toHaveBeenCalledWith('product-1');
    });
  });

  describe('reindexProducts', () => {
    it('should reindex all products successfully', async () => {
      const mockProducts = [
        {
          id: 'product-1',
          tenantId: 'tenant-1',
          sku: 'TEST-001',
          title: 'Test Product 1',
          status: 'ACTIVE',
          variants: [],
          categories: [],
          images: [],
        },
        {
          id: 'product-2',
          tenantId: 'tenant-1',
          sku: 'TEST-002',
          title: 'Test Product 2',
          status: 'ACTIVE',
          variants: [],
          categories: [],
          images: [],
        },
      ];

      prismaMock.product.findMany.mockResolvedValue(mockProducts);
      mockAlgoliaService.indexProducts.mockResolvedValue(undefined);

      const result = await caller.search.reindexProducts();

      expect(result.success).toBe(true);
      expect(result.message).toBe('Successfully reindexed 2 products');
      expect(result.count).toBe(2);
      expect(prismaMock.product.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-1',
          status: 'ACTIVE',
        },
        include: {
          variants: true,
          categories: true,
          images: true,
        },
      });
      expect(mockAlgoliaService.indexProducts).toHaveBeenCalledWith(mockProducts);
    });

    it('should handle empty product list', async () => {
      prismaMock.product.findMany.mockResolvedValue([]);

      const result = await caller.search.reindexProducts();

      expect(result.success).toBe(true);
      expect(result.message).toBe('Successfully reindexed 0 products');
      expect(result.count).toBe(0);
      expect(mockAlgoliaService.indexProducts).not.toHaveBeenCalled();
    });
  });

  describe('configureIndexes', () => {
    it('should configure indexes successfully', async () => {
      mockAlgoliaService.configureIndexes.mockResolvedValue(undefined);

      const result = await caller.search.configureIndexes();

      expect(result.success).toBe(true);
      expect(result.message).toBe('Search indexes configured successfully');
      expect(mockAlgoliaService.configureIndexes).toHaveBeenCalled();
    });
  });

  describe('getSearchStats', () => {
    it('should get search statistics successfully', async () => {
      prismaMock.product.count.mockResolvedValue(10);
      prismaMock.category.count.mockResolvedValue(5);

      const result = await caller.search.getSearchStats();

      expect(result.success).toBe(true);
      expect(result.data.totalProducts).toBe(10);
      expect(result.data.totalCategories).toBe(5);
      expect(result.data.indexedProducts).toBe(10);
      expect(result.data.lastIndexUpdate).toBeDefined();
    });
  });
});