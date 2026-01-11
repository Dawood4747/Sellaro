'use client'

import React, { useMemo, useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { trpc } from '../../../lib/trpc'
import { getOrCreateCartSession } from '../../../lib/cart-session'
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ecommerce/ui'
import { useToast } from '@ecommerce/ui'

export default function ProductDetailPage() {
  const params = useParams() as { id?: string }
  const productId = params?.id ?? ''
  const router = useRouter()

  const [qty, setQty] = useState<number>(1)
  const [variantId, setVariantId] = useState<string | undefined>(undefined)

  const utils = trpc.useContext()
  const sessionId = useMemo(() => getOrCreateCartSession(), [])
  const { toast } = useToast()

  const { data: product, isLoading, error } = trpc.product.getById.useQuery(
    { id: productId },
    { enabled: Boolean(productId), retry: false, refetchOnWindowFocus: false }
  )

  // Redirect + toast when product not found
  const hasRedirectedRef = useRef(false)
  const notFound = (error as any)?.data?.code === 'NOT_FOUND' || (!isLoading && !error && !product)

  useEffect(() => {
    if (notFound && !hasRedirectedRef.current) {
      hasRedirectedRef.current = true
      toast({ title: 'Product not found', description: 'We redirected you to the catalog.' })
      router.replace('/products')
    }
  }, [notFound, router, toast])

  const addItem = trpc.cart.addItem.useMutation({
    onSuccess: () => {
      utils.cart.get.invalidate({ sessionId })
      toast({
        title: 'Added to cart',
        description: `${qty} × ${product?.title ?? 'Item'} added to your cart`,
      })
    },
    onError: (err) => {
      toast({
        title: 'Something went wrong',
        description: err.message || 'Failed to add item to cart',
        variant: 'destructive',
      })
    },
  })

  const displayPrice = useMemo(() => {
    if (!product) return 0
    if (variantId) {
      const v = product.variants.find((x) => x.id === variantId)
      if (v?.price) return Number(v.price)
    }
    return Number(product.price || 0)
  }, [product, variantId])

  const handleAddToCart = () => {
    if (!product) return
    addItem.mutate({
      productId: product.id,
      variantId,
      quantity: Math.max(1, qty),
      sessionId,
    })
  }

  if (isLoading) return (
    <div className="container-app py-8">
      <Card>
        <CardContent className="p-6">Loading...</CardContent>
      </Card>
    </div>
  )
  // Remove inline Not Found UI and redirect instead
  if (notFound) return (
    <div className="container-app py-8">
      <Card>
        <CardContent className="p-6">Redirecting to catalog…</CardContent>
      </Card>
    </div>
  )
  if (error) return (
    <div className="container-app py-8">
      <Card>
        <CardContent className="p-6 text-destructive">Failed to load product.</CardContent>
      </Card>
    </div>
  )
  if (!product) return (
    <div className="container-app py-8">
      <Card>
        <CardContent className="p-6">Product not found.</CardContent>
      </Card>
    </div>
  )

  return (
    <div className="container-app py-8">
      <div className="mb-6 text-sm text-muted-foreground">
        <Link href="/products" className="hover:underline">Products</Link>
        <span className="mx-2">/</span>
        <span>{product.title}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card>
          <CardContent className="p-0">
            <div className="aspect-square rounded-lg bg-muted/40 flex items-center justify-center overflow-hidden">
              {product.images?.[0]?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.images[0].url} alt={product.images[0].altText || product.title} className="h-full w-full object-cover" />
              ) : (
                <div className="text-muted-foreground">No image</div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{product.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {product.shortDescription && (
              <p className="text-muted-foreground">{product.shortDescription}</p>
            )}

            <div className="text-3xl font-bold">${displayPrice.toFixed(2)}</div>

            {product.variants && product.variants.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="variant">Variant</Label>
                <Select value={variantId ?? undefined} onValueChange={(v) => setVariantId(v || undefined)}>
                  <SelectTrigger id="variant">
                    <SelectValue placeholder="Select variant" />
                  </SelectTrigger>
                  <SelectContent>
                    {product.variants.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.title} {v.price ? `- $${Number(v.price).toFixed(2)}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-center gap-3">
              <div className="space-y-2">
                <Label htmlFor="qty">Qty</Label>
                <Input
                  id="qty"
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value) || 1)}
                  className="w-24"
                />
              </div>
              <Button onClick={handleAddToCart} disabled={addItem.isLoading} className="btn-primary-gradient mt-6">
                {addItem.isLoading ? 'Adding…' : 'Add to Cart'}
              </Button>
            </div>

            {product.description && (
              <div className="prose dark:prose-invert max-w-none">
                <h2>Description</h2>
                <p>{product.description}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}