'use client'

import { useSession } from 'next-auth/react'
import { Button } from '@ecommerce/ui'
import Link from 'next/link'
import { PageHeader } from '../../components/page-header'

export default function DashboardPage() {
  const { data: session } = useSession()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome to your seller dashboard${session?.user ? `, ${session.user.name || session.user.email}` : ''}.`}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/products/create">
              <Button size="sm">Add product</Button>
            </Link>
            <Link href="/orders">
              <Button variant="secondary" size="sm">View orders</Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-lg border card-elevated">
          <h3 className="text-lg font-semibold mb-2">User Management</h3>
          <p className="text-muted-foreground mb-4">Manage users and their roles within your organization.</p>
          <Link href="/users">
            <Button>Manage Users</Button>
          </Link>
        </div>

        <div className="p-6 rounded-lg border card-elevated">
          <h3 className="text-lg font-semibold mb-2">Products</h3>
          <p className="text-muted-foreground mb-4">Add and manage your product catalog.</p>
          <Link href="/products">
            <Button>Manage Products</Button>
          </Link>
        </div>

        <div className="p-6 rounded-lg border card-elevated">
          <h3 className="text-lg font-semibold mb-2">Orders</h3>
          <p className="text-muted-foreground mb-4">View and process customer orders.</p>
          <Link href="/orders">
            <Button>View Orders</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}