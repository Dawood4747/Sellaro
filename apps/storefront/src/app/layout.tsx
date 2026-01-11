import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { TRPCProvider } from '../components/providers/trpc-provider'
import { TenantProvider } from '../components/providers/tenant-provider'
import { AuthProvider } from '@ecommerce/auth'
import Link from 'next/link'
import { Button, Toaster } from '@ecommerce/ui'
import { ShoppingCart, Store as StoreIcon } from 'lucide-react'
import { ThemeToggle } from '../components/theme-toggle'
import CartIndicator from '../components/cart-indicator'
import AIChatbot from '../components/ai-chatbot'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Multi-Tenant E-commerce Platform',
  description: 'AI-powered e-commerce platform built for modern sellers',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-background text-foreground`}>
        {/* Site Shell */}
        <TenantProvider>
          <AuthProvider>
            <TRPCProvider>
              <header className="sticky top-0 z-40 w-full border-b border-border bg-background/70 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="container-app">
                  <div className="flex h-16 items-center justify-between">
                    <Link href="/" className="flex items-center gap-2 font-semibold">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                        <StoreIcon className="h-5 w-5" />
                      </span>
                      <span className="text-lg">Sellaro</span>
                    </Link>
                    <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
                      <Link href="/" className="hover:text-foreground">Home</Link>
                      <Link href="/products" className="hover:text-foreground">Products</Link>
                      <Link href="/auth/signin" className="hover:text-foreground">Sign in</Link>
                    </nav>
                    <div className="flex items-center gap-2">
                      <ThemeToggle />
                      <CartIndicator />
                      <div className="md:hidden">
                        {/* Mobile menu trigger could go here in the future */}
                      </div>
                    </div>
                  </div>
                </div>
              </header>

              <main className="min-h-[calc(100vh-4rem)]">
                {children}
              </main>

              <footer className="border-t border-border bg-background">
                <div className="container-app py-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <div className="flex items-center gap-2 font-semibold mb-3">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                        <StoreIcon className="h-4 w-4" />
                      </span>
                      <span>Sellaro</span>
                    </div>
                    <p className="text-sm text-muted-foreground">AI-powered multi-tenant commerce platform.</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Store</h3>
                    <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                      <li><Link href="/products" className="hover:text-foreground">Products</Link></li>
                      <li><Link href="/auth/signin" className="hover:text-foreground">Account</Link></li>
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Company</h3>
                    <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                      <li><a href="#" className="hover:text-foreground">About</a></li>
                      <li><a href="#" className="hover:text-foreground">Careers</a></li>
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Legal</h3>
                    <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                      <li><a href="#" className="hover:text-foreground">Privacy</a></li>
                      <li><a href="#" className="hover:text-foreground">Terms</a></li>
                    </ul>
                  </div>
                </div>
                <div className="border-t border-border">
                  <div className="container-app py-6 text-center text-xs text-muted-foreground">
                    © {new Date().getFullYear()} Sellaro. All rights reserved.
                  </div>
                </div>
              </footer>
            </TRPCProvider>
          </AuthProvider>
        </TenantProvider>
        {/* App-wide toasts */}
        <Toaster />
        
        {/* AI Chatbot Widget */}
        <AIChatbot />
      </body>
    </html>
  )
}