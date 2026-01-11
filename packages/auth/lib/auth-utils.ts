export interface AuthUser {
  id: string
  email: string
  name?: string | null
  role: string
  tenantId: string
  tenant: {
    id: string
    name: string
    subdomain: string
    domain: string
    status: string
  }
}

export function hasPermission(user: AuthUser, action: string): boolean {
  const { role } = user
  
  const permissions: Record<string, string[]> = {
    SUPER_ADMIN: ['*'],
    OWNER: ['*'],
    ADMIN: [
      'products:read',
      'products:write',
      'products:delete',
      'orders:read',
      'orders:write',
      'users:read',
      'users:write',
      'settings:read',
      'settings:write',
      'analytics:read',
    ],
    MANAGER: [
      'products:read',
      'products:write',
      'orders:read',
      'orders:write',
      'analytics:read',
    ],
    SELLER: [
      'products:read',
      'products:write',
      'orders:read',
    ],
    VIEWER: [
      'products:read',
      'orders:read',
      'analytics:read',
    ],
  }
  
  const userPermissions = permissions[role] || []
  
  if (userPermissions.includes('*')) {
    return true
  }
  
  return userPermissions.includes(action)
}