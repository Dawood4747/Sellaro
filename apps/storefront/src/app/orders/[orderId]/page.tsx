'use client'

import { useParams, usePathname } from 'next/navigation'
import Link from 'next/link'
import { trpc } from '../../../lib/trpc'
import { useSession } from 'next-auth/react'

export default function OrderDetailPage() {
  const params = useParams() as { orderId?: string }
  const orderId = params?.orderId ?? ''
  const pathname = usePathname()
  const { data: session, status } = useSession()

  const { data: order, isLoading, error } = trpc.checkout.getOrder.useQuery(
    { orderId },
    { enabled: Boolean(orderId) && status === 'authenticated' }
  )

  if (status === 'loading') {
    return (
      <main className="container-app max-w-3xl px-4 py-14">Checking authentication…</main>
    )
  }

  if (status !== 'authenticated') {
    const callbackUrl = encodeURIComponent(pathname || '/')
    return (
      <main className="container-app max-w-3xl px-4 py-14">
        <h1 className="text-3xl font-bold tracking-tight">Sign in required</h1>
        <p className="mt-2 text-muted-foreground">Please sign in to view your order details.</p>
        <div className="mt-6">
          <Link href={`/auth/signin?callbackUrl=${callbackUrl}`} className="btn-primary-gradient inline-flex rounded-md px-4 py-2">Sign In</Link>
        </div>
      </main>
    )
  }

  if (isLoading) {
    return (
      <main className="container-app max-w-3xl px-4 py-14">Loading order…</main>
    )
  }

  if (error || !order) {
    return (
      <main className="container-app max-w-3xl px-4 py-14">
        <h1 className="text-3xl font-bold tracking-tight">Order</h1>
          <p className="mt-2 text-destructive">Failed to load order details.</p>
        <div className="mt-6">
          <Link href="/products" className="btn-primary-gradient inline-flex rounded-md px-4 py-2">Continue Shopping</Link>
        </div>
      </main>
    )
  }

  const createdAt = order.createdAt ? new Date(order.createdAt).toLocaleString() : ''

  return (
    <main className="container-app max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight">Order Details</h1>
      <div className="mt-4 rounded-xl border bg-card p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="text-sm text-muted-foreground">Order Number</div>
            <div className="font-medium">{order.orderNumber || order.id}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Status</div>
            <div className="font-medium">{order.status}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Payment</div>
            <div className="font-medium">{order.paymentStatus}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Placed On</div>
            <div className="font-medium">{createdAt}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Total</div>
            <div className="font-semibold">${Number(order.total).toFixed(2)} {order.currency?.toUpperCase() || 'USD'}</div>
          </div>
        </div>
      </div>
      <div className="mt-6">
        <Link href="/products" className="btn-primary-gradient inline-flex rounded-md px-4 py-2">Continue Shopping</Link>
      </div>
    </main>
  )
}