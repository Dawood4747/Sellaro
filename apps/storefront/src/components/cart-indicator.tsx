"use client"

import Link from "next/link"
import { Button } from "@ecommerce/ui"
import { ShoppingCart } from "lucide-react"
import { useMemo } from "react"
import { trpc } from "../lib/trpc"
import { getOrCreateCartSession } from "../lib/cart-session"

export default function CartIndicator() {
  const sessionId = useMemo(() => getOrCreateCartSession(), [])
  const { data: cart } = trpc.cart.get.useQuery({ sessionId })

  const count = (cart?.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0)

  return (
    <Button variant="outline" size="sm" asChild>
      <Link href="/cart" className="flex items-center gap-2">
        <ShoppingCart className="h-4 w-4" />
        <span className="hidden sm:inline">Cart</span>
        {count > 0 && (
          <span
            aria-label={`Cart items: ${count}`}
            className="ml-1 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium leading-none text-primary-foreground"
          >
            {count}
          </span>
        )}
      </Link>
    </Button>
  )
}