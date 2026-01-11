'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Store } from 'lucide-react'
import { Button, Input, Card, CardHeader, CardTitle, CardDescription, CardContent, Select, SelectTrigger, SelectContent, SelectItem, SelectValue, cn } from '@ecommerce/ui'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tenant, setTenant] = useState('') // subdomain or cuid
  const [advancedTenant, setAdvancedTenant] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [tenantError, setTenantError] = useState('')
  const router = useRouter()

  const resolveTenantId = async (value: string) => {
    // If value looks like a cuid (starts with "c" and length > 20), assume it is already a tenantId
    if (/^c[a-z0-9]{20,}$/i.test(value)) return value

    // Otherwise treat as subdomain and resolve via a lightweight API route
    try {
      const res = await fetch(`/api/tenant/resolve?subdomain=${encodeURIComponent(value)}`)
      if (!res.ok) throw new Error('Resolve failed')
      const data = await res.json()
      return data?.tenantId || ''
    } catch {
      return ''
    }
  }

  const validateEmail = (value: string) => {
    if (!value) return 'Email is required'
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return re.test(value) ? '' : 'Please enter a valid email address'
  }
  const validatePassword = (value: string) => {
    if (!value) return 'Password is required'
    return value.length >= 6 ? '' : 'Password must be at least 6 characters'
  }
  const validateTenant = (value: string) => {
    if (!value) return 'Tenant is required'
    return ''
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    // Client-side validations
    const eErr = validateEmail(email)
    const pErr = validatePassword(password)
    const tErr = validateTenant(tenant)
    setEmailError(eErr)
    setPasswordError(pErr)
    setTenantError(tErr)
    if (eErr || pErr || tErr) {
      setError('Please correct the highlighted fields')
      return
    }

    setLoading(true)

    try {
      const tenantId = await resolveTenantId(tenant)
      if (!tenantId) {
        setError('Invalid tenant (use subdomain like "demo" or paste Tenant ID)')
        setLoading(false)
        return
      }

      const result = await signIn('credentials', {
        email,
        password,
        tenantId,
        redirect: false,
      })

      if (result?.error) {
        setError('Invalid credentials or tenant ID')
      } else {
        router.push('/dashboard')
      }
    } catch (err) {
      setError('An error occurred during sign in')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container animate-in fade-in-50">
      <div className="mb-6 flex items-center justify-center gap-2">
        <Store className="h-6 w-6 text-primary" />
        <span className="text-lg font-semibold tracking-tight">Sellaro</span>
      </div>
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle className="text-center heading-xl">Welcome back</CardTitle>
          <CardDescription className="text-center">
            Sign in to your seller dashboard
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <label htmlFor="email" className="block text-sm font-medium text-muted-foreground">
                Email
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (emailError) setEmailError(validateEmail(e.target.value))
                }}
                onBlur={() => setEmailError(validateEmail(email))}
                required
                placeholder="demo@example.com"
                className={cn('input-like', emailError && 'border-destructive/60 ring-1 ring-destructive/60 bg-destructive/5')}
                aria-invalid={!!emailError}
              />
              {emailError && (
                <p className="text-destructive text-xs animate-in fade-in-50">{emailError}</p>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className="block text-sm font-medium text-muted-foreground">
                Password
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (passwordError) setPasswordError(validatePassword(e.target.value))
                }}
                onBlur={() => setPasswordError(validatePassword(password))}
                required
                placeholder="demo1234"
                className={cn('input-like', passwordError && 'border-destructive/60 ring-1 ring-destructive/60 bg-destructive/5')}
                aria-invalid={!!passwordError}
              />
              {passwordError && (
                <p className="text-destructive text-xs animate-in fade-in-50">{passwordError}</p>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="tenant" className="block text-sm font-medium text-muted-foreground">
                Tenant (subdomain or ID)
              </label>
              <Input
                id="tenant"
                type="text"
                value={tenant}
                onChange={(e) => {
                  setTenant(e.target.value)
                  if (tenantError) setTenantError(validateTenant(e.target.value))
                }}
                onBlur={() => setTenantError(validateTenant(tenant))}
                required
                placeholder="demo or tenant cuid"
                className={cn('input-like', tenantError && 'border-destructive/60 ring-1 ring-destructive/60 bg-destructive/5')}
                aria-invalid={!!tenantError}
              />
              {tenantError && (
                <p className="text-destructive text-xs animate-in fade-in-50">{tenantError}</p>
              )}
            </div>

            {error && (
              <div className="text-destructive text-sm text-center animate-in fade-in-50">
                {error}
              </div>
            )}

            <Button type="submit" disabled={loading} className={cn('w-full', loading && 'animate-pulse')}>
              {loading ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Need help? Contact support or use tenant "demo" to try it out
      </p>
    </div>
  )
}