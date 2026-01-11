import { algoliasearch } from 'algoliasearch';
import type { Product, ProductVariant, Category } from '@ecommerce/database';

// Define search indexes
const PRODUCTS_INDEX = 'products';
const CATEGORIES_INDEX = 'categories';

// Initialize Algolia client lazily
let client: ReturnType<typeof algoliasearch> | null = null;

function getAlgoliaClient() {
  if (!client) {
    const appId = process.env.ALGOLIA_APPLICATION_ID;
    const apiKey = process.env.ALGOLIA_API_KEY;
    
    if (!appId || !apiKey) {
      throw new Error('Algolia credentials not configured. Please set ALGOLIA_APPLICATION_ID and ALGOLIA_API_KEY environment variables.');
    }
    
    client = algoliasearch(appId, apiKey);
  }
  
  return client;
}

// Product search record interface
interface ProductSearchRecord {
  objectID: string;
  tenantId: string;
  sku: string;
  title: string;
  description?: string;
  shortDescription?: string;
  price: number;
  compareAtPrice?: number;
  categories: string[];
  tags: string[];
  status: string;
  images: string[];
  variants: {
    id: string;
    sku: string;
    title: string;
    price?: number;
    attributes: Record<string, any>;
  }[];
  createdAt: number;
  updatedAt: number;
}

// Category search record interface
interface CategorySearchRecord {
  objectID: string;
  tenantId: string;
  name: string;
  description?: string;
  slug: string;
  parentId?: string;
  level: number;
  productCount: number;
  createdAt: number;
}

// Search filters interface
export interface SearchFilters {
  tenantId: string;
  categories?: string[];
  priceRange?: {
    min?: number;
    max?: number;
  };
  tags?: string[];
  status?: string;
  attributes?: Record<string, any>;
}

// Search options interface
export interface SearchOptions {
  page?: number;
  hitsPerPage?: number;
  facets?: string[];
  attributesToRetrieve?: string[];
  attributesToHighlight?: string[];
}

// Search result interface
export interface SearchResult {
  hits: ProductSearchRecord[];
  nbHits: number;
  page: number;
  nbPages: number;
  hitsPerPage: number;
  facets?: Record<string, Record<string, number>>;
  processingTimeMS: number;
}

class AlgoliaService {
  /**
   * Index a single product
   */
  async indexProduct(product: Product & {
    variants: ProductVariant[];
    categories: Category[];
    images: { url: string }[];
  }): Promise<void> {
    const record: ProductSearchRecord = {
      objectID: product.id,
      tenantId: product.tenantId,
      sku: product.sku,
      title: product.title,
      description: product.description || undefined,
      shortDescription: product.shortDescription || undefined,
      price: Number(product.price),
      compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice) : undefined,
      categories: product.categories.map(cat => cat.name),
      tags: product.metaKeywords ? product.metaKeywords.split(',').map(tag => tag.trim()).filter(Boolean) : [],
      status: product.status,
      images: product.images.map(img => img.url),
      variants: product.variants.map(variant => ({
        id: variant.id,
        sku: variant.sku,
        title: variant.title,
        price: variant.price ? Number(variant.price) : undefined,
        attributes: typeof variant.attributes === 'string' ? JSON.parse(variant.attributes) : variant.attributes || {},
      })),
      createdAt: product.createdAt.getTime(),
      updatedAt: product.updatedAt.getTime(),
    };

    const client = getAlgoliaClient();
    await client.saveObject({ indexName: 'products', body: record });
  }

  /**
   * Index multiple products in batch
   */
  async indexProducts(products: (Product & {
    variants: ProductVariant[];
    categories: Category[];
    images: { url: string }[];
  })[]): Promise<void> {
    const records: ProductSearchRecord[] = products.map(product => ({
      objectID: product.id,
      tenantId: product.tenantId,
      sku: product.sku,
      title: product.title,
      description: product.description || undefined,
      shortDescription: product.shortDescription || undefined,
      price: Number(product.price),
      compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice) : undefined,
      categories: product.categories.map(cat => cat.name),
      tags: product.metaKeywords ? product.metaKeywords.split(',').map(tag => tag.trim()).filter(Boolean) : [],
      status: product.status,
      images: product.images.map(img => img.url),
      variants: product.variants.map(variant => ({
        id: variant.id,
        sku: variant.sku,
        title: variant.title,
        price: variant.price ? Number(variant.price) : undefined,
        attributes: typeof variant.attributes === 'string' ? JSON.parse(variant.attributes) : variant.attributes || {},
      })),
      createdAt: product.createdAt.getTime(),
      updatedAt: product.updatedAt.getTime(),
    }));

    const client = getAlgoliaClient();
    await client.saveObjects({ indexName: 'products', objects: records as unknown as Record<string, unknown>[] });
  }

  /**
   * Remove product from index
   */
  async removeProduct(productId: string): Promise<void> {
    const client = getAlgoliaClient();
    await client.deleteObject({ indexName: 'products', objectID: productId });
  }

  /**
   * Search products with filters and options
   */
  async searchProducts(
    query: string,
    filters: SearchFilters,
    options: SearchOptions = {}
  ): Promise<SearchResult> {
    const {
      page = 0,
      hitsPerPage = 20,
      facets = ['categories', 'tags', 'status'],
      attributesToRetrieve,
      attributesToHighlight = ['title', 'description'],
    } = options;

    // Build filter string
    const filterParts: string[] = [`tenantId:${filters.tenantId}`];

    if (filters.categories && filters.categories.length > 0) {
      const categoryFilter = filters.categories.map(cat => `categories:"${cat}"`).join(' OR ');
      filterParts.push(`(${categoryFilter})`);
    }

    if (filters.tags && filters.tags.length > 0) {
      const tagFilter = filters.tags.map(tag => `tags:"${tag}"`).join(' OR ');
      filterParts.push(`(${tagFilter})`);
    }

    if (filters.status) {
      filterParts.push(`status:${filters.status}`);
    }

    // Build numeric filters for price range
    const numericFilters: string[] = [];
    if (filters.priceRange?.min !== undefined) {
      numericFilters.push(`price >= ${filters.priceRange.min}`);
    }
    if (filters.priceRange?.max !== undefined) {
      numericFilters.push(`price <= ${filters.priceRange.max}`);
    }

    const searchParams: any = {
      query,
      filters: filterParts.join(' AND '),
      page,
      hitsPerPage,
      facets,
      attributesToHighlight,
    };

    if (numericFilters.length > 0) {
      searchParams.numericFilters = numericFilters;
    }

    if (attributesToRetrieve) {
      searchParams.attributesToRetrieve = attributesToRetrieve;
    }

    const client = getAlgoliaClient();
    const result = await client.searchSingleIndex({ indexName: 'products', searchParams: { ...searchParams, query } });

    return {
      hits: result.hits as ProductSearchRecord[],
      nbHits: result.nbHits ?? 0,
      page: result.page ?? 0,
      nbPages: result.nbPages ?? 0,
      hitsPerPage: result.hitsPerPage ?? 20,
        facets: result.facets,
        processingTimeMS: result.processingTimeMS ?? 0,
    };
  }

  /**
   * Get search suggestions/autocomplete
   */
  async getSuggestions(query: string, tenantId: string, limit: number = 5): Promise<string[]> {
    const client = getAlgoliaClient();
    const result = await client.searchSingleIndex({ indexName: 'products', searchParams: {
      query,
      filters: `tenantId:${tenantId}`,
      hitsPerPage: limit,
      attributesToRetrieve: ['title'],
      attributesToHighlight: [],
    } });

    return result.hits.map((hit: any) => hit.title);
  }

  /**
   * Index a category
   */
  async indexCategory(category: Category & { _count?: { products: number } }): Promise<void> {
    const record: CategorySearchRecord = {
      objectID: category.id,
      tenantId: category.tenantId,
      name: category.name,
      description: category.description || undefined,
      slug: category.slug,
      parentId: category.parentId || undefined,
      level: 0, // TODO: Calculate based on parent hierarchy
      productCount: category._count?.products || 0,
      createdAt: category.createdAt.getTime(),
    };

    const client = getAlgoliaClient();
    await client.saveObject({ indexName: 'categories', body: record });
  }

  /**
   * Remove category from index
   */
  async removeCategory(categoryId: string): Promise<void> {
    const client = getAlgoliaClient();
    await client.deleteObject({ indexName: 'categories', objectID: categoryId });
  }

  /**
   * Configure index settings
   */
  async configureIndexes(): Promise<void> {
    const client = getAlgoliaClient();
    
    // Configure products index
    await client.setSettings({
      indexName: 'products',
      indexSettings: {
        searchableAttributes: [
          'title',
          'description',
          'shortDescription',
          'sku',
          'tags',
          'categories',
        ],
        attributesForFaceting: [
          'tenantId',
          'categories',
          'tags',
          'status',
          'variants.attributes',
        ],
        customRanking: [
          'desc(createdAt)',
          'asc(price)',
        ],
        ranking: [
          'typo',
          'geo',
          'words',
          'filters',
          'proximity',
          'attribute',
          'exact',
          'custom',
        ],
      }
    });

    // Configure categories index
    await client.setSettings({
      indexName: 'categories',
      indexSettings: {
        searchableAttributes: [
          'name',
          'description',
          'slug',
        ],
        attributesForFaceting: [
          'tenantId',
          'level',
          'parentId',
        ],
        customRanking: [
          'desc(productCount)',
          'asc(level)',
        ],
      }
    });
  }

  /**
   * Clear all objects for a tenant (useful for testing or tenant deletion)
   */
  async clearTenantData(tenantId: string): Promise<void> {
    const client = getAlgoliaClient();
    
    await client.deleteBy({
      indexName: 'products',
      deleteByParams: {
        filters: `tenantId:${tenantId}`,
      }
    });
    await client.deleteBy({
      indexName: 'categories',
      deleteByParams: {
        filters: `tenantId:${tenantId}`,
      }
    });
  }
}

// Export singleton instance
export const algoliaService = new AlgoliaService();
export { AlgoliaService };