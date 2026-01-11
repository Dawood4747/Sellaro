import { describe, it, expect } from 'vitest'
import { hasPermission, type AuthUser } from '../lib/auth-utils'

describe('Auth Utils', () => {
  describe('hasPermission', () => {
    const createUser = (role: string): AuthUser => ({
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      role,
      tenantId: 'tenant1',
      tenant: {
        id: 'tenant1',
        name: 'Test Store',
        subdomain: 'test',
        domain: 'test.com',
        status: 'ACTIVE',
      },
    })

    it('should grant all permissions to OWNER', () => {
      const user = createUser('OWNER')
      
      expect(hasPermission(user, 'products:read')).toBe(true)
      expect(hasPermission(user, 'products:write')).toBe(true)
      expect(hasPermission(user, 'products:delete')).toBe(true)
    })

    it('should grant limited permissions to SELLER', () => {
      const user = createUser('SELLER')
      
      expect(hasPermission(user, 'products:read')).toBe(true)
      expect(hasPermission(user, 'products:write')).toBe(true)
      expect(hasPermission(user, 'products:delete')).toBe(false)
    })
  })
})