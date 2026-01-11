'use client'

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@ecommerce/ui'
import { useAuth } from '@ecommerce/auth'
// import { useTenant } from '../../components/providers/tenant-context'

export default function UnauthorizedPage() {
  const { user, logout } = useAuth()
  // const tenant = useTenant()
  const tenant = { subdomain: 'demo', name: 'Demo Store' }
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-foreground">
            Access Denied
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            You don't have permission to access this resource on {tenant.subdomain}
          </p>
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">Insufficient Permissions</CardTitle>
            <CardDescription>
              {user && user.email ? (
                <>You are signed in as {user.email} with {user.role} role, but you don't have the required permissions.</>
              ) : (
                <>You need to sign in to access this resource.</>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-md">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-destructive" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm text-destructive">
                    {user ? (
                      'Contact your store administrator to request access to this feature.'
                    ) : (
                      'Please sign in with an account that has the required permissions.'
                    )}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="space-y-2">
              {user ? (
                <>
                  <Button 
                    onClick={() => window.history.back()}
                    className="w-full"
                  >
                    Go back
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={logout}
                    className="w-full"
                  >
                    Sign out and try different account
                  </Button>
                </>
              ) : (
                <>
                  <Button 
                    onClick={() => window.location.href = '/auth/signin'}
                    className="w-full"
                  >
                    Sign in
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => window.location.href = '/'}
                    className="w-full"
                  >
                    Go to homepage
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}