import { Providers } from './providers'
import './globals.css'

export const metadata = {
  title: 'Sellaro Admin Portal',
  description: 'Create and manage your e-commerce store',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground">
        <Providers>
          <div className="container-app">
            {children}
          </div>
        </Providers>
      </body>
    </html>
  )
}