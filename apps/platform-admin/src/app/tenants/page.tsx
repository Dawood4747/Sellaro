"use client"

import { useState } from 'react'
import { trpc } from '../lib/trpc'
import { Card, CardContent, CardHeader, CardTitle, Input, Button } from '@ecommerce/ui'
import Link from 'next/link'

export default function TenantsPage() {
  const [search, setSearch] = useState('')
  const { data, error, isLoading, refetch } = trpc.platform.listTenants.useQuery({ limit: 20, offset: 0, search })

  const handleSearch = () => {
    refetch()
  }

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>Tenants</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 mb-4">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tenants..." className="max-w-sm" />
            <Button onClick={handleSearch}>Search</Button>
          </div>

          {isLoading && <p className="text-muted-foreground">Loading tenants...</p>}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded p-3">
              <p className="text-destructive text-sm mb-2">
                {error.data?.code === 'UNAUTHORIZED' || error.data?.code === 'FORBIDDEN'
                  ? 'You must be signed in as SUPER_ADMIN to view tenants.'
                  : 'Failed to load tenants.'}
              </p>
              {(error.data?.code === 'UNAUTHORIZED' || error.data?.code === 'FORBIDDEN') && (
                <Link href="/login">
                  <Button size="sm" variant="outline">Go to Login</Button>
                </Link>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data?.tenants.map((tenant) => (
              <Card key={tenant.id} className="bg-muted">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">{tenant.name}</h3>
                      <p className="text-sm text-muted-foreground">{tenant.subdomain}.sellaro.com</p>
                      {tenant.domain && (
                        <p className="text-sm text-muted-foreground">Domain: {tenant.domain}</p>
                      )}
                    </div>
                    <span className="text-xs px-2 py-1 rounded bg-background border border-border">
                      {tenant.status}
                    </span>
                  </div>
                  <div className="mt-3">
                    <Link href={`/tenants/${tenant.id}`}>
                      <Button variant="outline" size="sm">View</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {data && (
            <div className="mt-4 text-sm text-muted-foreground">Total: {data.total}</div>
          )}
        </CardContent>
      </Card>
    </div>
  )}