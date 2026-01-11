// Auth utilities
export { 
  hasPermission,
  type AuthUser
} from './lib/auth-utils'

// NextAuth configuration
export { 
  authOptions, 
  createAuthMiddleware, 
  createTRPCAuthMiddleware, 
  requireRole, 
  requirePermission 
} from './lib/auth-config'

// Components
export { AuthProvider } from './components/auth-provider'

// Hooks
export { useAuth } from './hooks/use-auth'