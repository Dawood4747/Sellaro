'use client'

import { useSearchParams } from 'next/navigation'
import { Button, Card, CardContent } from '@ecommerce/ui'
import { CheckCircle, ExternalLink, ArrowRight, Store, Settings, Users } from 'lucide-react'
import Link from 'next/link'

export default function SuccessPage() {
  const searchParams = useSearchParams()
  const subdomain = searchParams.get('subdomain')

  const storeUrl = `https://${subdomain}.sellaro.com`
  const dashboardUrl = `https://dashboard.sellaro.com`

  return (
    <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4">
      <div className="max-w-2xl w-full space-y-8">
        {/* Success Header */}
        <div className="text-center">
          <CheckCircle className="h-20 w-20 text-primary mx-auto mb-6" />
          <h1 className="text-4xl font-bold text-foreground mb-4">
            🎉 Congratulations!
          </h1>
          <p className="text-xl text-muted-foreground mb-2">
            Your store has been successfully created
          </p>
          {subdomain && (
            <p className="text-lg text-primary font-semibold">
              {subdomain}.sellaro.com
            </p>
          )}
        </div>

        {/* Next Steps */}
        <Card>
          <CardContent className="p-8">
            <h2 className="text-2xl font-semibold text-foreground mb-6">
              What's Next?
            </h2>
            
            <div className="space-y-6">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="flex items-center justify-center w-8 h-8 bg-muted rounded-full">
                    <span className="text-sm font-semibold text-primary">1</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-medium text-foreground mb-2">
                    Check Your Email
                  </h3>
                  <p className="text-muted-foreground">
                    We've sent you login credentials and setup instructions to get started with your store.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="flex items-center justify-center w-8 h-8 bg-muted rounded-full">
                    <span className="text-sm font-semibold text-primary">2</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-medium text-foreground mb-2">
                    Access Your Dashboard
                  </h3>
                  <p className="text-muted-foreground mb-3">
                    Log in to your seller dashboard to add products, customize your theme, and manage your store.
                  </p>
                  <Button asChild>
                    <Link href={dashboardUrl} target="_blank" rel="noopener noreferrer">
                      <Settings className="h-4 w-4 mr-2" />
                      Open Dashboard
                      <ExternalLink className="h-4 w-4 ml-2" />
                    </Link>
                  </Button>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="flex items-center justify-center w-8 h-8 bg-muted rounded-full">
                    <span className="text-sm font-semibold text-primary">3</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-medium text-foreground mb-2">
                    Visit Your Store
                  </h3>
                  <p className="text-muted-foreground mb-3">
                    See how your store looks to customers and test the shopping experience.
                  </p>
                  {subdomain && (
                    <Button variant="outline" asChild>
                      <Link href={storeUrl} target="_blank" rel="noopener noreferrer">
                        <Store className="h-4 w-4 mr-2" />
                        View Store
                        <ExternalLink className="h-4 w-4 ml-2" />
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Quick Actions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Button variant="outline" className="h-auto p-4 flex flex-col items-center space-y-2">
                <Users className="h-6 w-6 text-primary" />
                <span className="text-sm font-medium">Invite Team</span>
                <span className="text-xs text-muted-foreground text-center">
                  Add team members to help manage your store
                </span>
              </Button>
              
              <Button variant="outline" className="h-auto p-4 flex flex-col items-center space-y-2">
                <Store className="h-6 w-6 text-primary" />
                <span className="text-sm font-medium">Add Products</span>
                <span className="text-xs text-muted-foreground text-center">
                  Start building your product catalog
                </span>
              </Button>
              
              <Button variant="outline" className="h-auto p-4 flex flex-col items-center space-y-2">
                <Settings className="h-6 w-6 text-primary" />
                <span className="text-sm font-medium">Customize Theme</span>
                <span className="text-xs text-muted-foreground text-center">
                  Make your store uniquely yours
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Support */}
        <div className="text-center">
          <p className="text-muted-foreground mb-4">
            Need help getting started? Our support team is here to help!
          </p>
          <div className="space-x-4">
            <Button variant="outline" asChild>
              <Link href="mailto:support@sellaro.com">
                Contact Support
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="https://docs.sellaro.com" target="_blank" rel="noopener noreferrer">
                View Documentation
                <ExternalLink className="h-4 w-4 ml-2" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Create Another Store */}
        <div className="text-center pt-8 border-t border-border">
          <p className="text-muted-foreground mb-4">
            Want to create another store?
          </p>
          <Button asChild>
            <Link href="/onboarding">
              <ArrowRight className="h-4 w-4 mr-2" />
              Create Another Store
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}