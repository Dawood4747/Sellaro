'use client'

import Link from 'next/link'

export default function CheckoutCancelPage() {
  return (
    <main className="container-app max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight">Checkout Canceled</h1>
      <p className="mt-2 text-muted-foreground">Your checkout was canceled. You can return to your cart and continue shopping.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/cart" className="btn-primary-gradient inline-flex rounded-md px-4 py-2">Return to Cart</Link>
        <Link href="/products" className="inline-flex rounded-md border px-4 py-2 hover:bg-muted">Browse Products</Link>
      </div>
    </main>
  )
}