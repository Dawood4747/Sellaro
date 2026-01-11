import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@ecommerce/ui'

export default function HomePage() {
  return (
    <div className="max-w-4xl mx-auto">
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>Platform Administration</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground mb-4">
            Manage tenants and platform-level settings. This area is restricted to SUPER_ADMIN users.
          </p>
          <div className="flex gap-3">
            <Link href="/tenants">
              <Button>View Tenants</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}