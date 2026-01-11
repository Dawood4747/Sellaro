'use client'

import Link from 'next/link'
import { trpc } from '../../lib/trpc'
import { getOrCreateCartSession } from '../../lib/cart-session'
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@ecommerce/ui'
import { useToast } from '@ecommerce/ui'

export default function CartPage() {
  const sessionId = getOrCreateCartSession()

  const utils = trpc.useContext()
  const { toast } = useToast()
  const cartQuery = trpc.cart.get.useQuery({ sessionId })
  const updateItem = trpc.cart.updateItem.useMutation({
    onSuccess: () => {
      utils.cart.get.invalidate({ sessionId })
      toast({ title: 'Cart updated' })
    },
    onError: (err) => toast({ title: 'Update failed', description: err.message, variant: 'destructive' }),
  })
  const removeItem = trpc.cart.removeItem.useMutation({
    onSuccess: () => {
      utils.cart.get.invalidate({ sessionId })
      toast({ title: 'Item removed' })
    },
    onError: (err) => toast({ title: 'Remove failed', description: err.message, variant: 'destructive' }),
  })

  if (cartQuery.isLoading) {
    return <main className="container-app max-w-4xl px-4 py-14"><Card><CardContent className="p-6">Loading cart…</CardContent></Card></main>
  }

  const cart = cartQuery.data

  if (!cart || cart.items.length === 0) {
    return (
      <main className="container-app py-10">
        <h1 className="mb-6">Your Cart</h1>
        <p className="mt-2 text-muted-foreground">You have no items in your cart yet.</p>

        <Card className="mt-8">
          <CardContent className="p-8 text-center">
            <div className="text-muted-foreground">Your cart is empty. Start exploring our products.</div>
            <Button asChild className="mt-6">
              <Link href="/products">Browse Products</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  const handleQtyChange = (cartItemId: string, newQty: number) => {
    updateItem.mutate({ cartItemId, quantity: Math.max(0, newQty) })
  }

  const handleRemove = (cartItemId: string) => {
    removeItem.mutate({ cartItemId })
  }

  const currency = 'USD'

  return (
    <main className="container-app py-10">
      <h1 className="mb-6">Your Cart</h1>

      <div className="mt-8 grid grid-cols-1 gap-6">
        {cart.items.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 overflow-hidden rounded-md bg-muted/40 flex items-center justify-center">
                  {item.product.image?.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.product.image.url} alt={item.product.image.altText || item.product.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="text-xs text-muted-foreground">No Image</div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{item.product.title}</div>
                  {item.variant && (
                    <div className="text-sm text-muted-foreground">{item.variant.title}</div>
                  )}
                  <div className="mt-1 text-sm text-muted-foreground">${item.variant?.price?.toFixed(2) || item.product.price.toFixed(2)} {currency}</div>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleQtyChange(item.id, item.quantity - 1)}>-</Button>
                  <Input
                    type="number"
                    className="w-16 text-center"
                    min={0}
                    value={item.quantity}
                    onChange={(e) => handleQtyChange(item.id, Number(e.target.value) || 0)}
                  />
                  <Button variant="outline" size="sm" onClick={() => handleQtyChange(item.id, item.quantity + 1)}>+</Button>
                </div>

                <div className="w-24 text-right font-medium">
                  ${(item.lineTotal).toFixed(2)}
                </div>

            <Button variant="ghost" className="ml-4 text-destructive hover:text-destructive/80" onClick={() => handleRemove(item.id)}>
              Remove
            </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-8 flex justify-end">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Subtotal</span>
              <span>${cart.subtotal.toFixed(2)} {currency}</span>
            </div>
            <div className="mt-1 flex justify-between text-sm text-muted-foreground">
              <span>Shipping</span>
              <span>Calculated at checkout</span>
            </div>
            <div className="mt-4 flex justify-between text-lg font-semibold">
              <span>Total</span>
              <span>${cart.total.toFixed(2)} {currency}</span>
            </div>

            <Button asChild className="mt-4 w-full">
              <Link href="/checkout">Proceed to Checkout</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}