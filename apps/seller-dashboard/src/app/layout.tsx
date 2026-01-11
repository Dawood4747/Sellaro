'use client'

import './globals.css'
import { trpc } from '../lib/trpc'
import { Sidebar } from '../components/sidebar'
import { Toaster } from '@ecommerce/ui'
import { SessionProvider } from 'next-auth/react'
import { usePathname } from 'next/navigation'
import { Topbar } from '../components/topbar'

function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const isAuth = pathname?.startsWith('/auth')

  return (
    <html lang="en">
      <body className={isAuth ? 'min-h-screen auth' : 'min-h-screen bg-gray-50'}>
        <SessionProvider>
          <div className={isAuth ? 'min-h-screen' : 'flex min-h-screen'}>
            {/* Hide sidebar on auth routes */}
            {!isAuth && <Sidebar />}
            <main className={isAuth ? 'flex min-h-screen items-center justify-center p-6' : 'flex-1 p-0'}>
              {!isAuth && <Topbar />}
              <div className={isAuth ? '' : 'p-6 container-app'}>
                {children}
              </div>
            </main>
          </div>
          <Toaster />
        </SessionProvider>
      </body>
    </html>
  )
}

export default trpc.withTRPC(RootLayout)