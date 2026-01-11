"use client"

import { useParams, useRouter } from 'next/navigation'
import { trpc } from '../../lib/trpc'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@ecommerce/ui'

export default function TenantDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const id = params?.id as string

  const { data, error, isLoading } = trpc.platform.getTenantById.useQuery({ id }, { enabled: !!id })
  const updateStatus = trpc.platform.updateTenantStatus.useMutation()

  const handleSuspend = async () => {
    if (!id) return
    await updateStatus.mutateAsync({ id, status: 'SUSPENDED' })
  }

  const handleActivate = async () => {
    if (!id) return
    await updateStatus.mutateAsync({ id, status: 'ACTIVE' })
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>Tenant Details</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="text-muted-foreground">Loading tenant...</p>}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded p-3">
              <p className="text-destructive text-sm">
                {error.data?.code === 'UNAUTHORIZED' || error.data?.code === 'FORBIDDEN'
                  ? 'You must be signed in as SUPER_ADMIN to view tenant details.'
                  : 'Failed to load tenant.'}
              </p>
            </div>
          )}

          {data && (
            <div className="space-y-3">
              <div>
                <h2 className="text-xl font-semibold">{data.name}</h2>
                <p className="text-sm text-muted-foreground">{data.subdomain}.sellaro.com</p>
                {data.domain && <p className="text-sm text-muted-foreground">Domain: {data.domain}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-1 rounded bg-background border border-border">{data.status}</span>
                {data.status !== 'SUSPENDED' ? (
                  <Button variant="destructive" size="sm" onClick={handleSuspend} disabled={updateStatus.isLoading}>
                    Suspend
                  </Button>
                ) : (
                  <Button variant="default" size="sm" onClick={handleActivate} disabled={updateStatus.isLoading}>
                    Activate
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => router.push('/tenants')}>Back</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}