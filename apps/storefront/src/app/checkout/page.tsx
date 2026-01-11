"use client"

import { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { trpc } from "../../lib/trpc"
import { getOrCreateCartSession } from "../../lib/cart-session"
import { useSession } from "next-auth/react"

interface ShippingAddress {
  country: string
  state?: string
  city?: string
  postalCode?: string
  line1?: string
  line2?: string
}

export default function CheckoutPage() {
  const router = useRouter()
  const sessionId = getOrCreateCartSession()
  const utils = trpc.useContext()
  const { data: authSession } = useSession()

  const [shippingAddress, setShippingAddress] = useState<ShippingAddress>({
    country: 'US',
    state: '',
    city: '',
    postalCode: '',
    line1: '',
    line2: '',
  })
  const [selectedShippingMethod, setSelectedShippingMethod] = useState<string>('standard')

  const cartQuery = trpc.cart.get.useQuery({ sessionId })
  const calculateShipping = trpc.checkout.calculateShipping.useQuery(
    { 
      cartId: cartQuery.data?.id || '', 
      shippingAddress 
    },
    { 
      enabled: !!cartQuery.data?.id && !!shippingAddress.country 
    }
  )
  const calculateTax = trpc.checkout.calculateTax.useQuery(
    { 
      cartId: cartQuery.data?.id || '', 
      shippingAddress 
    },
    { 
      enabled: !!cartQuery.data?.id && !!shippingAddress.country 
    }
  )
  const createSession = trpc.checkout.createSession.useMutation({
    onSuccess: async () => {
      await utils.cart.get.invalidate({ sessionId })
    },
  })

  const origin = useMemo(() => {
    if (typeof window === "undefined") return ""
    return window.location.origin
  }, [])

  if (cartQuery.isLoading || calculateShipping.isLoading || calculateTax.isLoading) {
    return (
      <main className="container-app max-w-4xl px-4 py-14">Loading checkout…</main>
    )
  }

  const cart = cartQuery.data

  if (!cart || !cart.id || cart.items.length === 0) {
    return (
      <main className="container-app max-w-4xl px-4 py-14">
        <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>
        <p className="mt-2 text-muted-foreground">Your cart is empty.</p>
        <div className="mt-6">
          <Link href="/cart" className="btn-primary-gradient inline-flex rounded-md px-4 py-2">Return to Cart</Link>
        </div>
      </main>
    )
  }

  const subtotal = cart.items.reduce((sum, item) => sum + item.lineTotal, 0)
  const shippingOptions = calculateShipping.data?.shippingOptions || []
  const selectedShipping = shippingOptions.find(option => option.method === selectedShippingMethod)
  const shippingCost = selectedShipping?.cost || 0
  const taxData = calculateTax.data
  const taxAmount = taxData?.taxAmount || 0
  const total = subtotal + shippingCost + taxAmount

  const handleCheckout = async () => {
    try {
      const successUrl = `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`
      const cancelUrl = `${origin}/checkout/cancel`

      const res = await createSession.mutateAsync({
        cartId: cart.id,
        successUrl,
        cancelUrl,
        customerEmail: authSession?.user?.email || undefined,
        shippingAddress,
        shippingMethod: selectedShippingMethod as 'standard' | 'expedited' | 'overnight',
      })

      if (res?.url) {
        window.location.href = res.url
      }
    } catch (err) {
      console.error("Failed to start checkout:", err)
      alert("Failed to start checkout. Please try again.")
    }
  }

  const handleAddressChange = (field: keyof ShippingAddress, value: string) => {
    setShippingAddress(prev => ({ ...prev, [field]: value }))
  }

  return (
    <main className="container-app max-w-4xl px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Shipping Address */}
          <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Shipping Address</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium">Country</label>
                <select
                  value={shippingAddress.country}
                  onChange={(e) => handleAddressChange('country', e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                >
                  <option value="US">United States</option>
                  <option value="CA">Canada</option>
                  <option value="GB">United Kingdom</option>
                  <option value="DE">Germany</option>
                  <option value="FR">France</option>
                  <option value="AU">Australia</option>
                  <option value="JP">Japan</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium">State/Province</label>
                <input
                  type="text"
                  value={shippingAddress.state}
                  onChange={(e) => handleAddressChange('state', e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">City</label>
                <input
                  type="text"
                  value={shippingAddress.city}
                  onChange={(e) => handleAddressChange('city', e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium">Postal Code</label>
                <input
                  type="text"
                  value={shippingAddress.postalCode}
                  onChange={(e) => handleAddressChange('postalCode', e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                />
              </div>
            </div>
          </div>

          {/* Shipping Method */}
          {shippingOptions.length > 0 && (
            <div className="rounded-xl border bg-card p-6 shadow-sm">
              <h2 className="text-xl font-semibold">Shipping Method</h2>
              <div className="mt-4 space-y-3">
                {shippingOptions.map((option) => (
                  <label key={option.method} className="flex items-center justify-between rounded-lg border p-3 cursor-pointer hover:bg-gray-50">
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name="shipping"
                        value={option.method}
                        checked={selectedShippingMethod === option.method}
                        onChange={(e) => setSelectedShippingMethod(e.target.value)}
                        className="h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="ml-3">
                        <div className="font-medium capitalize">{option.method}</div>
                        <div className="text-sm text-muted-foreground">{option.estimatedDays} days</div>
                      </div>
                    </div>
                    <div className="font-medium">${option.cost.toFixed(2)}</div>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Order Summary */}
        <div>
          <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Order Summary</h2>
            <div className="mt-4 space-y-4">
              {cart.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{item.product.title}</div>
                    <div className="text-sm text-muted-foreground">Qty: {item.quantity}</div>
                  </div>
                  <div className="font-medium">${item.lineTotal.toFixed(2)}</div>
                </div>
              ))}
            </div>
            
            <div className="mt-6 space-y-2 border-t pt-4">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              {shippingCost > 0 && (
                <div className="flex justify-between">
                  <span>Shipping ({selectedShippingMethod})</span>
                  <span>${shippingCost.toFixed(2)}</span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>Tax {taxData && `(+${(taxData.taxRate * 100).toFixed(1)}%)`}</span>
                  <span>${taxAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-2 text-lg font-semibold">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>

            <button
              onClick={handleCheckout}
              disabled={createSession.isLoading || calculateShipping.isLoading || calculateTax.isLoading || !shippingAddress.country}
              className="btn-primary-gradient mt-6 inline-flex w-full justify-center rounded-md px-4 py-2 disabled:opacity-60"
            >
              {createSession.isLoading ? "Redirecting…" : "Pay with Stripe"}
            </button>

            <div className="mt-3 text-center">
              <Link href="/cart" className="text-sm text-muted-foreground hover:underline">Back to Cart</Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}