'use client'

import { Button, Card, CardContent, CardHeader, CardTitle } from '@ecommerce/ui'
import { useTenant } from '../components/providers/tenant-context'
import { trpc } from '../lib/trpc'
import { useMemo } from 'react'
import { useToast } from '@ecommerce/ui'
import { getOrCreateCartSession } from '../lib/cart-session'

export default function HomePage() {
  const tenant = useTenant()
  const { data: tenantData, isLoading: tenantLoading } = trpc.tenant.getCurrent.useQuery()
  const { data: stats, isLoading: statsLoading } = trpc.tenant.getStats.useQuery()
  const { data: products, isLoading: productsLoading } = trpc.product.getAll.useQuery({
    limit: 6,
    status: 'ACTIVE'
  })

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

  if (tenantLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-primary border-t-transparent" aria-label="Loading" />
      </div>
    )
  }

  return (
    <main className="container-app py-10">
      {/* Store Header */}
      <div className="text-center mb-12">
        <h1>
          Welcome to {tenantData?.name || 'Our Store'}
        </h1>
        <p className="mt-4 text-lg">
          AI-powered e-commerce platform - Store ID: {tenant.tenantId}
        </p>
        <div className="mt-2 text-sm text-muted-foreground">
          Subdomain: {tenant.subdomain} | Domain: {tenant.domain}
        </div>
      </div>

      {/* Store Stats */}
      {!statsLoading && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Products</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{stats.products}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Orders</CardTitle>
            </CardHeader>
            <CardContent>
        <div className="text-2xl font-bold text-primary">{stats.orders}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Users</CardTitle>
            </CardHeader>
            <CardContent>
        <div className="text-2xl font-bold text-primary">{stats.users}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
            </CardHeader>
            <CardContent>
        <div className="text-2xl font-bold text-primary">
                ${Number(stats.revenue).toFixed(2)}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Featured Products */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold text-foreground mb-6">Featured Products</h2>
        {productsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="h-64">
                <CardContent className="h-full animate-pulse bg-muted" />
              </Card>
            ))}
          </div>
        ) : products?.products.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.products.map((product) => (
              <Card key={product.id} className="overflow-hidden">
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
                  <h3 className="font-semibold text-foreground mb-2">{product.title}</h3>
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
                      Stock: {product.totalInventory}
                    </div>
                  </div>
                  <Button
                    className="btn-primary-gradient w-full mt-3"
                    size="sm"
                    disabled={addItem.isLoading}
                    onClick={() => addItem.mutate({ productId: product.id, variantId: product.variants?.[0]?.id, quantity: 1, sessionId })}
                  >
                    {addItem.isLoading ? 'Adding…' : 'Add to Cart'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <div className="text-muted-foreground">No products available yet.</div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Platform Features */}
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">AI-First Commerce</CardTitle></CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Autonomous AI agents manage your store, optimize pricing, and handle customer service
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Financial OS</CardTitle></CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Complete financial management with instant payouts, expense tracking, and revenue-based financing
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Omnichannel Selling</CardTitle></CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Sell across Instagram, TikTok, Amazon, and more from a single dashboard
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}