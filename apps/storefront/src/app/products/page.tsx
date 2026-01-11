'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ecommerce/ui'
import { trpc } from '../../lib/trpc'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useToast } from '@ecommerce/ui'
import { getOrCreateCartSession } from '../../lib/cart-session'

interface ProductFilters {
  category?: string
  minPrice?: number
  maxPrice?: number
  search?: string
  sortBy?: 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc' | 'created_desc'
}

export default function ProductsPage() {
  const searchParams = useSearchParams()
  const [filters, setFilters] = useState<ProductFilters>({
    category: searchParams.get('category') || undefined,
    search: searchParams.get('search') || undefined,
    sortBy: (searchParams.get('sortBy') as ProductFilters['sortBy']) || 'created_desc'
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [searchInput, setSearchInput] = useState(filters.search || '')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const limit = 12

  // Use Algolia search when there's a search query, otherwise use regular product listing
  const { data: searchResults, isLoading: isSearchLoading } = trpc.search.searchProducts.useQuery(
    {
      query: filters.search || '',
      filters: {
        categories: filters.category ? [filters.category] : undefined,
        priceRange: filters.minPrice || filters.maxPrice ? {
          min: filters.minPrice,
          max: filters.maxPrice
        } : undefined,
        status: 'ACTIVE'
      },
      options: {
        page: currentPage - 1,
        hitsPerPage: limit
      }
    },
    {
      enabled: !!filters.search && filters.search.length > 0
    }
  )
  
  // Fallback to regular product listing when no search query
  const { data: regularProducts, isLoading: isRegularLoading } = trpc.product.getAll.useQuery({
    limit,
    offset: (currentPage - 1) * limit,
    status: 'ACTIVE',
    search: filters.search && filters.search.length > 0 ? filters.search : undefined
  }, {
    enabled: !filters.search || filters.search.length === 0
  })
  
  // Choose the appropriate data source and normalize the data
  const products = useMemo(() => {
    if (filters.search && filters.search.length > 0) {
      // Algolia search results - normalize to match regular product structure
      return searchResults?.data ? {
        products: searchResults.data.hits.map(hit => ({
          id: hit.objectID,
          title: hit.title,
          description: hit.description,
          shortDescription: hit.shortDescription,
          price: hit.price,
          compareAtPrice: hit.compareAtPrice,
          totalInventory: hit.variants.reduce((total: number, variant: any) => total + (variant.inventory || 0), 0),
          images: hit.images.map((url: string, index: number) => ({
            id: `${hit.objectID}-image-${index}`,
            url,
            altText: hit.title,
            position: index,
            productId: hit.objectID
          })),
          variants: hit.variants || [],
          categories: hit.categories.map((name: string) => ({
            category: {
              id: name.toLowerCase().replace(/\s+/g, '-'),
              name,
              slug: name.toLowerCase().replace(/\s+/g, '-')
            }
          }))
        })),
        total: searchResults.data.nbHits,
        hasMore: searchResults.data.page < searchResults.data.nbPages - 1
      } : undefined
    } else {
      // Regular product listing
      return regularProducts
    }
  }, [filters.search, searchResults, regularProducts])
  
  const isLoading = filters.search && filters.search.length > 0 ? isSearchLoading : isRegularLoading

  const { data: categories } = trpc.product.getCategories.useQuery()
  
  // Search suggestions for autocomplete
  const { data: suggestions } = trpc.search.getSuggestions.useQuery(
    {
      query: searchInput,
      limit: 5
    },
    {
      enabled: searchInput.length > 2 && showSuggestions
    }
  )

  // Cart session + mutation wiring
  const utils = trpc.useContext()
  const sessionId = useMemo(() => getOrCreateCartSession(), [])
  const { toast } = useToast()
  const addItem = trpc.cart.addItem.useMutation({
    onSuccess: () => {
      utils.cart.get.invalidate({ sessionId })
      toast({ title: 'Added to cart', description: 'Item added to your cart' })
    },
    onError: (err) => {
      toast({ title: 'Failed to add', description: err.message || 'Please try again', variant: 'destructive' })
    },
  })

  const handleFilterChange = (newFilters: Partial<ProductFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }))
    setCurrentPage(1)
  }
  
  const handleSearchInputChange = (value: string) => {
    setSearchInput(value)
    if (value.length > 0) {
      setShowSuggestions(true)
    } else {
      setShowSuggestions(false)
      handleFilterChange({ search: undefined })
    }
  }
  
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setShowSuggestions(false)
    handleFilterChange({ search: searchInput || undefined })
  }
  
  const handleSuggestionClick = (suggestion: string) => {
    setSearchInput(suggestion)
    setShowSuggestions(false)
    handleFilterChange({ search: suggestion })
  }
  
  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchInputRef.current && !searchInputRef.current.contains(event.target as Node)) {
        setShowSuggestions(false)
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const totalPages = products ? Math.ceil(products.total / limit) : 0

  return (
    <div className="container-app py-8">
      {/* Header */}
      <div className="mb-8 text-center lg:text-left">
        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">All Products</h1>
        <p className="text-muted-foreground">Discover our complete collection of products</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Filters Sidebar */}
        <div className="lg:w-64 flex-shrink-0">
          <Card>
            <CardHeader>
              <CardTitle>Filters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Search */}
              <div className="space-y-2 relative">
                <Label htmlFor="search">Search</Label>
                <form onSubmit={handleSearchSubmit}>
                  <div className="relative" ref={searchInputRef}>
                    <Input
                      id="search"
                      type="text"
                      placeholder="Search products..."
                      value={searchInput}
                      onChange={(e) => handleSearchInputChange(e.target.value)}
                      onFocus={() => searchInput.length > 2 && setShowSuggestions(true)}
                      className="pr-10"
                    />
                    <button
                      type="submit"
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </button>
                    
                    {/* Search Suggestions */}
                    {showSuggestions && suggestions?.data && suggestions.data.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 max-h-60 overflow-y-auto">
                        {suggestions.data.map((suggestion, index) => (
                          <button
                            key={index}
                            type="button"
                            className="w-full text-left px-4 py-2 hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                            onClick={() => handleSuggestionClick(suggestion)}
                          >
                            <div className="flex items-center space-x-2">
                              <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                              </svg>
                              <span className="text-sm">{suggestion}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </form>
              </div>

              {/* Categories */}
              {categories && categories.length > 0 && (
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select
                    value={filters.category ?? undefined}
                    onValueChange={(val) => handleFilterChange({ category: val === '__all__' ? undefined : val })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All Categories</SelectItem>
                      {categories.map((category: { id: string; name: string }) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Price Range */}
              <div className="space-y-2">
                <Label>Price Range</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    placeholder="Min"
                    value={filters.minPrice || ''}
                    onChange={(e) => handleFilterChange({ minPrice: e.target.value ? Number(e.target.value) : undefined })}
                  />
                  <Input
                    type="number"
                    placeholder="Max"
                    value={filters.maxPrice || ''}
                    onChange={(e) => handleFilterChange({ maxPrice: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </div>
              </div>

              {/* Sort By */}
              <div className="space-y-2">
                <Label>Sort By</Label>
                <Select
                  value={filters.sortBy || 'created_desc'}
                  onValueChange={(val) => handleFilterChange({ sortBy: val as ProductFilters['sortBy'] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="created_desc">Newest First</SelectItem>
                    <SelectItem value="name_asc">Name A-Z</SelectItem>
                    <SelectItem value="name_desc">Name Z-A</SelectItem>
                    <SelectItem value="price_asc">Price Low to High</SelectItem>
                    <SelectItem value="price_desc">Price High to Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Clear Filters */}
              <Button
                variant="outline"
                onClick={() => {
                  setFilters({})
                  setCurrentPage(1)
                }}
                className="w-full"
              >
                Clear Filters
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Products Grid */}
        <div className="flex-1">
          {/* Results Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-2">
              <div className="text-sm text-muted-foreground">
                {products ? `Showing ${products.products.length} of ${products.total} products` : 'Loading...'}
              </div>
              {filters.search && filters.search.length > 0 && (
                <div className="flex items-center space-x-1 text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded-full">
                  <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                  </svg>
                  <span>AI Search</span>
                </div>
              )}
            </div>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <Card key={i} className="h-80">
                  <CardContent className="h-full p-0">
                    <div className="h-48 bg-muted animate-pulse" />
                    <div className="p-4 space-y-2">
                      <div className="h-4 w-3/4 bg-muted animate-pulse rounded" />
                      <div className="h-3 w-1/2 bg-muted animate-pulse rounded" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Products Grid */}
          {!isLoading && products?.products.length ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                {products.products.map((product) => (
                  <Link key={product.id} href={`/products/${product.id}`}>
                    <Card className="overflow-hidden card-elevated hover:shadow-md transition-shadow cursor-pointer">
                      <div className="h-48 bg-muted flex items-center justify-center">
                        {product.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img 
                            src={product.images[0].url} 
                            alt={product.images[0].altText || product.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="text-muted-foreground">No Image</div>
                        )}
                      </div>
                      <CardContent className="p-4">
                        <h3 className="font-semibold text-foreground mb-2 line-clamp-2">{product.title}</h3>
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                          {product.shortDescription || product.description}
                        </p>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="text-lg font-bold text-foreground">
                              ${Number(product.price).toFixed(2)}
                            </span>
                            {product.compareAtPrice && (
                              <span className="text-sm text-muted-foreground line-through">
                                ${Number(product.compareAtPrice).toFixed(2)}
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {product.totalInventory > 0 ? `${product.totalInventory} in stock` : 'Out of stock'}
                          </div>
                        </div>
                        <Button
                          className="btn-primary-gradient w-full mt-3"
                          size="sm"
                          disabled={addItem.isLoading || product.totalInventory <= 0}
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            addItem.mutate({ productId: product.id, variantId: product.variants?.[0]?.id, quantity: 1, sessionId })
                          }}
                        >
                          {addItem.isLoading ? 'Adding…' : 'Add to Cart'}
                        </Button>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  
                  <div className="flex space-x-1">
                    {[...Array(totalPages)].map((_, i) => {
                      const page = i + 1
                      if (page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)) {
                        return (
                          <Button
                            key={page}
                            variant={currentPage === page ? 'default' : 'outline'}
                            onClick={() => setCurrentPage(page)}
                            className="w-10 h-10"
                          >
                            {page}
                          </Button>
                        )
                      } else if (page === currentPage - 2 || page === currentPage + 2) {
                        return <span key={page} className="px-2">...</span>
                      }
                      return null
                    })}
                  </div>

                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          ) : (
            !isLoading && (
              <Card className="text-center">
                <CardContent className="py-12">
                  <div className="text-muted-foreground mb-4">No products found matching your criteria.</div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setFilters({})
                      setCurrentPage(1)
                    }}
                  >
                    Clear Filters
                  </Button>
                </CardContent>
              </Card>
            )
          )}
        </div>
      </div>
    </div>
  )
}