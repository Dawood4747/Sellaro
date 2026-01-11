'use client'

import { createContext, useContext, ReactNode } from 'react'

interface TenantContextType {
  tenantId: string
  subdomain?: string
  domain?: string
  name?: string
}

const TenantContext = createContext<TenantContextType | null>(null)

interface TenantContextProviderProps {
  children: ReactNode
  tenant?: TenantContextType
}

export function TenantContextProvider({ children, tenant }: TenantContextProviderProps) {
  // For now, provide mock data
  const mockTenant: TenantContextType = {
    tenantId: 'demo-tenant',
    subdomain: 'demo',
    domain: 'demo.localhost',
    name: 'Demo Store'
  }
  
  return (
    <TenantContext.Provider value={tenant || mockTenant}>
      {children}
    </TenantContext.Provider>
  )
}

export function useTenant() {
  const context = useContext(TenantContext)
  if (!context) {
    throw new Error('useTenant must be used within a TenantContextProvider')
  }
  return context
}