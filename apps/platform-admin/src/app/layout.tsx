import { Providers } from './providers'
import './globals.css'

export const metadata = {
  title: 'Sellaro Platform Admin',
  description: 'Platform-level administration for multi-tenant management',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground">
        <Providers>
          <div className="container mx-auto p-6">{children}</div>
        </Providers>
      </body>
    </html>
  )
}