'use client'

import { useSession, signOut } from 'next-auth/react'
import { type AuthUser } from '../lib/auth-utils'

export function useAuth(): {
  user: AuthUser | null
  loading: boolean
  isAuthenticated: boolean
  logout: () => Promise<void>
  hasPermission: (action: string) => boolean
} {
  const { data: session, status } = useSession()

  const user: AuthUser | null = session?.user ? {
    id: (session.user as any).id!,
    email: session.user.email!,
    name: session.user.name,
    role: (session.user as any).role || 'VIEWER',
    tenantId: (session.user as any).tenantId || '',
    tenant: (session.user as any).tenant || {
      id: '',
      name: '',
      subdomain: '',
      domain: '',
      status: 'ACTIVE',
    },
  } : null

  const loading = status === 'loading'
  const isAuthenticated = status === 'authenticated'

  const logout = async () => {
    await signOut({ redirect: true, callbackUrl: '/auth/signin' })
  }

  const hasPermission = (action: string): boolean => {
    if (!user) return false
    
    const { hasPermission: checkPermission } = require('../lib/auth-utils')
    return checkPermission(user, action)
  }

  return {
    user,
    loading,
    isAuthenticated,
    logout,
    hasPermission,
  }
}