"use client"

import { signIn, signOut, useSession } from 'next-auth/react'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@ecommerce/ui'

export default function LoginPage() {
  const { data: session, status } = useSession()

  const isAuthenticated = status === 'authenticated'

  return (
    <div className="max-w-md mx-auto">
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>Platform Admin Login</CardTitle>
        </CardHeader>
        <CardContent>
          {!isAuthenticated ? (
            <div className="space-y-3">
              <p className="text-muted-foreground text-sm">
                Sign in with your SUPER_ADMIN account to access platform administration.
              </p>
              <Button onClick={() => signIn()}>Sign In</Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-muted-foreground text-sm">Signed in as {session.user?.email}</p>
              <div className="flex gap-2">
                <Button onClick={() => signOut()} variant="outline">Sign Out</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}