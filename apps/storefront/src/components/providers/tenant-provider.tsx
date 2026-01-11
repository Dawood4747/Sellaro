import { headers } from 'next/headers'
import { getTenantFromHeaders } from '@ecommerce/api'
import { TenantContextProvider } from './tenant-context'

/**
 * Server component that provides tenant context
 */
export async function TenantProvider({ children }: { children: React.ReactNode }) {
  const tenant = await getTenantFromHeaders()
  
  if (!tenant) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
  <h1 className="text-2xl font-bold text-foreground mb-4">Store Not Found</h1>
  <p className="text-muted-foreground">
            The store you're looking for doesn't exist or is not available.
          </p>
        </div>
      </div>
    )
  }

  return (
    <TenantContextProvider tenant={tenant}>
      {children}
    </TenantContextProvider>
  )
}