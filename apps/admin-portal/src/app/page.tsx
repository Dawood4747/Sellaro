import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@ecommerce/ui'
import { ArrowRight, Building2, Sparkles, Users, ShoppingCart, BarChart3, Zap } from 'lucide-react'
import Link from 'next/link'

export default function AdminPortalPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900">Sellaro</h1>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="outline" asChild>
                <Link href="https://docs.sellaro.com" target="_blank">
                  Documentation
                </Link>
              </Button>
              <Button asChild>
                <Link href="/onboarding">
                  Create Store
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <h2 className="text-5xl font-bold text-gray-900 mb-6">
            Build Your Dream Store with
            <span className="text-blue-600"> AI-Powered</span> E-commerce
          </h2>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Create a professional online store in minutes with our intelligent platform. 
            From AI-powered product descriptions to automated customer support, we've got you covered.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild>
              <Link href="/onboarding">
                <Sparkles className="h-5 w-5 mr-2" />
                Start Building Your Store
                <ArrowRight className="h-4 w-4 ml-2" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="https://demo.sellaro.com" target="_blank">
                View Live Demo
              </Link>
            </Button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow card-elevated">
            <CardHeader>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <Sparkles className="h-6 w-6 text-blue-600" />
              </div>
              <CardTitle>AI-Powered Setup</CardTitle>
              <CardDescription>
                Our AI analyzes your business and automatically configures your store with optimized settings, themes, and content.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow card-elevated">
            <CardHeader>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <Users className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle>Multi-Tenant Architecture</CardTitle>
              <CardDescription>
                Secure, scalable infrastructure that isolates your data while providing enterprise-grade performance and reliability.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow card-elevated">
            <CardHeader>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <ShoppingCart className="h-6 w-6 text-purple-600" />
              </div>
              <CardTitle>Complete E-commerce Suite</CardTitle>
              <CardDescription>
                Everything you need: product management, order processing, payment integration, inventory tracking, and more.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow card-elevated">
            <CardHeader>
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center mb-4">
                <BarChart3 className="h-6 w-6 text-yellow-600" />
              </div>
              <CardTitle>Advanced Analytics</CardTitle>
              <CardDescription>
                Real-time insights into your sales, customer behavior, inventory levels, and business performance metrics.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow card-elevated">
            <CardHeader>
              <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
                <Zap className="h-6 w-6 text-red-600" />
              </div>
              <CardTitle>Lightning Fast</CardTitle>
              <CardDescription>
                Built on modern technology stack with edge computing and CDN for blazing fast loading times worldwide.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow card-elevated">
            <CardHeader>
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-4">
                <Building2 className="h-6 w-6 text-indigo-600" />
              </div>
              <CardTitle>Enterprise Ready</CardTitle>
              <CardDescription>
                Scalable architecture supporting multiple stores, team collaboration, advanced permissions, and enterprise integrations.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* CTA Section */}
        <Card className="border-0 shadow-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white card-elevated">
          <CardContent className="p-12 text-center">
            <h3 className="text-3xl font-bold mb-4">
              Ready to Transform Your Business?
            </h3>
            <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
              Join thousands of merchants who have already built successful online stores with Sellaro. 
              Start your journey today - it takes less than 5 minutes!
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/onboarding">
                  <Sparkles className="h-5 w-5 mr-2" />
                  Create Your Store Now
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-blue-600" asChild>
                <Link href="mailto:sales@sellaro.com">
                  Talk to Sales
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Footer */}
      <div className="bg-white border-t">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center space-x-3 mb-4 md:mb-0">
              <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
                <Building2 className="h-4 w-4 text-white" />
              </div>
              <span className="text-gray-600">© 2024 Sellaro. All rights reserved.</span>
            </div>
            <div className="flex items-center space-x-6">
              <Link href="https://docs.sellaro.com" className="text-gray-600 hover:text-blue-600" target="_blank">
                Documentation
              </Link>
              <Link href="mailto:support@sellaro.com" className="text-gray-600 hover:text-blue-600">
                Support
              </Link>
              <Link href="https://status.sellaro.com" className="text-gray-600 hover:text-blue-600" target="_blank">
                Status
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}