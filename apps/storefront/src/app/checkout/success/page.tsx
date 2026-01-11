'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { trpc } from '../../../lib/trpc'
import { clearCartSession, getOrCreateCartSession } from '../../../lib/cart-session'

export default function CheckoutSuccessPage() {
  const search = useSearchParams()
  const sessionId = search.get('session_id') || ''
  const [error, setError] = useState<string | null>(null)
  const [orderId, setOrderId] = useState<string | null>(null)

  const handleSuccess = trpc.checkout.handleSuccess.useMutation()
  const utils = trpc.useContext()

  useEffect(() => {
    const run = async () => {
      if (!sessionId) {
        setError('Missing checkout session id')
        return
      }
      try {
        const res = await handleSuccess.mutateAsync({ sessionId })
        if (res?.orderId) {
          setOrderId(res.orderId)
        }
        // Clear guest cart session and invalidate cart cache
        clearCartSession()
        const sid = getOrCreateCartSession() // rehydrate new session id
        await utils.cart.get.invalidate({ sessionId: sid })
      } catch (e: any) {
        setError(e?.message || 'Failed to confirm payment')
      }
    }
    run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  return (
    <main className="container-app max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight">Payment Successful</h1>
      {error ? (
        <p className="mt-2 text-destructive">{error}</p>
      ) : (
        <p className="mt-2 text-muted-foreground">Thank you for your purchase! Your order has been confirmed.</p>
      )}
      {orderId && (
        <div className="mt-3">
          <Link href={`/orders/${orderId}`} className="text-primary hover:underline">View your order</Link>
        </div>
      )}
      <div className="mt-6">
        <Link href="/products" className="btn-primary-gradient inline-flex rounded-md px-4 py-2">Continue Shopping</Link>
      </div>
    </main>
  )
}