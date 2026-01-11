'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Textarea, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ecommerce/ui'
import { trpc } from '../lib/trpc'
import { Loader2, CheckCircle, ArrowRight, ArrowLeft, Building2, User, Settings, Palette, Sparkles } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'

type StepId = 'business' | 'owner' | 'store' | 'theme' | 'features' | 'review'

interface OnboardingData {
  business: {
    name: string
    subdomain: string
    domain: string
    industry: string
  }
  owner: {
    name: string
    email: string
  }
  store: {
    currency: string
    timezone: string
    locale: string
    businessType: string
  }
  theme: {
    primaryColor: string
    secondaryColor: string
    fontFamily: string
  }
  features: {
    inventory: boolean
    analytics: boolean
    multiLocation: boolean
    subscriptions: boolean
    marketplace: boolean
    mobileApp: boolean
  }
}

const steps = [
  { id: 'business' as StepId, title: 'Business Info', icon: Building2 },
  { id: 'owner' as StepId, title: 'Owner Details', icon: User },
  { id: 'store' as StepId, title: 'Store Settings', icon: Settings },
  { id: 'theme' as StepId, title: 'Theme', icon: Palette },
  { id: 'features' as StepId, title: 'Features', icon: Sparkles },
  { id: 'review' as StepId, title: 'Review', icon: CheckCircle },
]

export default function OnboardingContent() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted) {
      // Add a small delay to ensure QueryClient is fully initialized
      const timer = setTimeout(() => {
        setReady(true)
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [mounted])

  // Client-side guard with additional delay for QueryClient initialization
  if (typeof window === 'undefined' || !mounted || !ready) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <OnboardingContentInner router={router} />
    </div>
  )
}

function OnboardingContentInner({ router }: { router: any }) {
  // Use a try-catch approach to handle QueryClient availability
  let queryClient;
  try {
    queryClient = useQueryClient();
  } catch (error) {
    // QueryClient not available yet
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Initializing...</p>
        </div>
      </div>
    );
  }
  
  const [currentStep, setCurrentStep] = useState<StepId>('business')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  // Additional check for QueryClient availability
  if (!queryClient) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Initializing...</p>
        </div>
      </div>
    )
  }

  const [data, setData] = useState<OnboardingData>({
    business: {
      name: '',
      subdomain: '',
      domain: '',
      industry: '',
    },
    owner: {
      name: '',
      email: '',
    },
    store: {
      currency: 'USD',
      timezone: 'UTC',
      locale: 'en-US',
      businessType: 'retail',
    },
    theme: {
      primaryColor: '#3B82F6',
      secondaryColor: '#10B981',
      fontFamily: 'Inter',
    },
    features: {
      inventory: true,
      analytics: true,
      multiLocation: false,
      subscriptions: false,
      marketplace: false,
      mobileApp: false,
    },
  })

  const [subdomainToCheck, setSubdomainToCheck] = useState<string | null>(null)

  // Clear subdomain check when subdomain changes
  useEffect(() => {
    if (data.business.subdomain !== subdomainToCheck) {
      setSubdomainToCheck(null)
      setError('')
    }
  }, [data.business.subdomain, subdomainToCheck])
  
  const checkSubdomain = trpc.tenant.checkSubdomainAvailability.useQuery(
    { subdomain: subdomainToCheck || '' },
    { 
      enabled: !!subdomainToCheck,
      retry: false,
      refetchOnWindowFocus: false
    }
  )
  const createTenant = trpc.tenant.create.useMutation()

  const currentStepIndex = steps.findIndex(step => step.id === currentStep)
  const isLastStep = currentStepIndex === steps.length - 1
  const isFirstStep = currentStepIndex === 0

  const handleNext = async () => {
    if (currentStep === 'business' && data.business.subdomain) {
      // If we haven't checked this subdomain yet, trigger the check
      if (subdomainToCheck !== data.business.subdomain) {
        setSubdomainToCheck(data.business.subdomain)
        return // Wait for the query to complete
      }
      
      // Check the result of the subdomain availability query
      if (checkSubdomain.isLoading) {
        return // Still loading, don't proceed
      }
      
      if (checkSubdomain.error) {
        setError('Failed to check subdomain availability')
        return
      }
      
      if (checkSubdomain.data && !checkSubdomain.data.available) {
        setError('This subdomain is already taken. Please choose another one.')
        return
      }
    }

    setError('')
    if (!isLastStep) {
      setCurrentStep(steps[currentStepIndex + 1].id)
    }
  }

  const handlePrevious = () => {
    if (!isFirstStep) {
      setCurrentStep(steps[currentStepIndex - 1].id)
    }
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError('')

    try {
      const settings = {
        currency: data.store.currency,
        timezone: data.store.timezone,
        locale: data.store.locale,
        businessType: data.store.businessType,
        theme: data.theme,
        features: data.features,
        industry: data.business.industry,
      }

      const result = await createTenant.mutateAsync({
        name: data.business.name,
        subdomain: data.business.subdomain,
        domain: data.business.domain,
        ownerEmail: data.owner.email,
        ownerName: data.owner.name,
        settings,
      })

      setSuccess(true)
      
      // If Stripe Connect onboarding URL is provided, redirect to it
      if (result.stripeOnboardingUrl) {
        setTimeout(() => {
          window.location.href = result.stripeOnboardingUrl
        }, 2000)
      } else {
        setTimeout(() => {
          router.push(`/success?subdomain=${data.business.subdomain}`)
        }, 2000)
      }
    } catch (error) {
      console.error('Failed to create tenant:', error)
      setError('Failed to create your store. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const updateData = (section: keyof OnboardingData, field: string, value: any) => {
    setData(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }))
  }

  const generateSubdomain = (businessName: string) => {
    return businessName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
  }

  if (success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-2xl border-0 bg-white/90 backdrop-blur-sm">
          <CardContent className="p-10 text-center">
            <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="h-10 w-10 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-foreground mb-4">Store Created Successfully!</h2>
            <p className="text-lg text-muted-foreground mb-6">Your e-commerce store is being set up.</p>
            
            <div className="bg-muted rounded-lg p-4 mb-6">
              <p className="text-sm text-muted-foreground mb-1">Your store URL:</p>
              <p className="font-mono text-primary font-semibold">
                https://{data.business.subdomain}.sellaro.com
              </p>
            </div>
            
            <div className="bg-blue-50 rounded-lg p-4 mb-6">
              <p className="text-sm text-blue-700 mb-2">
                <strong>Next Step:</strong> Complete your Stripe Connect onboarding to start accepting payments
              </p>
              <p className="text-xs text-blue-600">
                You'll be redirected to Stripe to verify your business details
              </p>
            </div>
            
            <div className="flex items-center justify-center text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              <span className="text-sm">Redirecting to Stripe...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto">
        {/* Progress Steps */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-8">
            {steps.map((step, index) => {
              const Icon = step.icon
              const isActive = step.id === currentStep
              const isCompleted = steps.findIndex(s => s.id === currentStep) > index
              
              return (
                <div key={step.id} className="flex flex-col items-center relative">
                  <div className={`
                    w-16 h-16 rounded-full flex items-center justify-center mb-3 transition-all duration-300
                    ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-lg scale-110'
                        : isCompleted
                        ? 'bg-primary/80 text-primary-foreground'
                        : 'bg-background text-muted-foreground border-2 border-border'
                    }
                  `}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className={`text-sm font-medium ${
                    isActive ? 'text-primary' : isCompleted ? 'text-primary' : 'text-muted-foreground'
                  }`}>
                    {step.title}
                  </span>
                  
                  {index < steps.length - 1 && (
                    <div className={`
                      absolute top-8 left-16 w-20 h-0.5 transition-colors duration-300
                      ${isCompleted ? 'bg-primary/60' : 'bg-muted'}
                    `} />
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Main Content */}
        <Card className="shadow-2xl border-0 bg-card backdrop-blur-sm">
          <CardContent className="p-8">
            {/* Title Section */}
            <div className="text-center mb-8">
              <h1 className="text-4xl font-bold text-foreground mb-3">
                {steps.find(s => s.id === currentStep)?.title}
              </h1>
              <p className="text-lg text-muted-foreground">
                {currentStep === 'business' && 'Tell us about your business'}
                {currentStep === 'owner' && 'Owner information'}
                {currentStep === 'store' && 'Configure your store settings'}
                {currentStep === 'theme' && 'Choose your store theme'}
                {currentStep === 'features' && 'Select features for your store'}
                {currentStep === 'review' && 'Review your store configuration'}
              </p>
            </div>

            {/* Step Content */}
            {currentStep === 'business' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="businessName" className="text-base font-medium">Business Name</Label>
                    <Input
                      id="businessName"
                      value={data.business.name}
                      onChange={(e) => {
                        updateData('business', 'name', e.target.value)
                        if (!data.business.subdomain) {
                          updateData('business', 'subdomain', generateSubdomain(e.target.value))
                        }
                      }}
                      placeholder="Enter your business name"
                      className="mt-2 h-12"
                    />
                  </div>
                  <div>
                    <Label htmlFor="industry" className="text-base font-medium">Industry</Label>
                    <Select value={data.business.industry} onValueChange={(value) => updateData('business', 'industry', value)}>
                      <SelectTrigger className="mt-2 h-12">
                        <SelectValue placeholder="Select your industry" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="fashion">Fashion</SelectItem>
                        <SelectItem value="electronics">Electronics</SelectItem>
                        <SelectItem value="food">Food & Beverage</SelectItem>
                        <SelectItem value="health">Health & Beauty</SelectItem>
                        <SelectItem value="home">Home & Garden</SelectItem>
                        <SelectItem value="sports">Sports & Outdoors</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="subdomain" className="text-base font-medium">Store Subdomain</Label>
                  <div className="mt-2 flex">
                    <Input
                      id="subdomain"
                      value={data.business.subdomain}
                      onChange={(e) => updateData('business', 'subdomain', e.target.value)}
                      placeholder="your-store"
                      className="h-12 rounded-r-none"
                    />
                    <div className="bg-muted border border-l-0 border-border px-4 flex items-center rounded-r-md">
                      <span className="text-muted-foreground">.sellaro.com</span>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">This will be your store's web address</p>
                </div>
                
                <div>
                  <Label htmlFor="domain" className="text-base font-medium">Custom Domain (Optional)</Label>
                  <Input
                    id="domain"
                    value={data.business.domain}
                    onChange={(e) => updateData('business', 'domain', e.target.value)}
                    placeholder="www.yourstore.com"
                    className="mt-2 h-12"
                  />
                  <p className="text-sm text-muted-foreground mt-1">You can add your own domain later</p>
                </div>
              </div>
            )}

            {currentStep === 'owner' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="ownerName" className="text-base font-medium">Full Name</Label>
                    <Input
                      id="ownerName"
                      value={data.owner.name}
                      onChange={(e) => updateData('owner', 'name', e.target.value)}
                      placeholder="Enter your full name"
                      className="mt-2 h-12"
                    />
                  </div>
                  <div>
                    <Label htmlFor="ownerEmail" className="text-base font-medium">Email Address</Label>
                    <Input
                      id="ownerEmail"
                      type="email"
                      value={data.owner.email}
                      onChange={(e) => updateData('owner', 'email', e.target.value)}
                      placeholder="Enter your email"
                      className="mt-2 h-12"
                    />
                  </div>
                </div>
              </div>
            )}

            {currentStep === 'store' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="currency" className="text-base font-medium">Currency</Label>
                    <Select value={data.store.currency} onValueChange={(value) => updateData('store', 'currency', value)}>
                      <SelectTrigger className="mt-2 h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD - US Dollar</SelectItem>
                        <SelectItem value="EUR">EUR - Euro</SelectItem>
                        <SelectItem value="GBP">GBP - British Pound</SelectItem>
                        <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                        <SelectItem value="AUD">AUD - Australian Dollar</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="timezone" className="text-base font-medium">Timezone</Label>
                    <Select value={data.store.timezone} onValueChange={(value) => updateData('store', 'timezone', value)}>
                      <SelectTrigger className="mt-2 h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/New_York">Eastern Time</SelectItem>
                        <SelectItem value="America/Chicago">Central Time</SelectItem>
                        <SelectItem value="America/Denver">Mountain Time</SelectItem>
                        <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                        <SelectItem value="Europe/London">London</SelectItem>
                        <SelectItem value="Europe/Paris">Paris</SelectItem>
                        <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="locale" className="text-base font-medium">Language</Label>
                    <Select value={data.store.locale} onValueChange={(value) => updateData('store', 'locale', value)}>
                      <SelectTrigger className="mt-2 h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en-US">English (US)</SelectItem>
                        <SelectItem value="en-GB">English (UK)</SelectItem>
                        <SelectItem value="es-ES">Spanish</SelectItem>
                        <SelectItem value="fr-FR">French</SelectItem>
                        <SelectItem value="de-DE">German</SelectItem>
                        <SelectItem value="it-IT">Italian</SelectItem>
                        <SelectItem value="pt-BR">Portuguese</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="businessType" className="text-base font-medium">Business Type</Label>
                    <Select value={data.store.businessType} onValueChange={(value) => updateData('store', 'businessType', value)}>
                      <SelectTrigger className="mt-2 h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="wholesale">Wholesale</SelectItem>
                        <SelectItem value="dropshipping">Dropshipping</SelectItem>
                        <SelectItem value="subscription">Subscription</SelectItem>
                        <SelectItem value="marketplace">Marketplace</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {currentStep === 'theme' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="primaryColor" className="text-base font-medium">Primary Color</Label>
                    <div className="mt-2 flex items-center space-x-3">
                      <Input
                        id="primaryColor"
                        type="color"
                        value={data.theme.primaryColor}
                        onChange={(e) => updateData('theme', 'primaryColor', e.target.value)}
                        className="w-16 h-12 p-1 border rounded"
                      />
                      <Input
                        value={data.theme.primaryColor}
                        onChange={(e) => updateData('theme', 'primaryColor', e.target.value)}
                        placeholder="#3B82F6"
                        className="flex-1 h-12"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="secondaryColor" className="text-base font-medium">Secondary Color</Label>
                    <div className="mt-2 flex items-center space-x-3">
                      <Input
                        id="secondaryColor"
                        type="color"
                        value={data.theme.secondaryColor}
                        onChange={(e) => updateData('theme', 'secondaryColor', e.target.value)}
                        className="w-16 h-12 p-1 border rounded"
                      />
                      <Input
                        value={data.theme.secondaryColor}
                        onChange={(e) => updateData('theme', 'secondaryColor', e.target.value)}
                        placeholder="#10B981"
                        className="flex-1 h-12"
                      />
                    </div>
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="fontFamily" className="text-base font-medium">Font Family</Label>
                  <Select value={data.theme.fontFamily} onValueChange={(value) => updateData('theme', 'fontFamily', value)}>
                    <SelectTrigger className="mt-2 h-12">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Inter">Inter</SelectItem>
                      <SelectItem value="Roboto">Roboto</SelectItem>
                      <SelectItem value="Open Sans">Open Sans</SelectItem>
                      <SelectItem value="Lato">Lato</SelectItem>
                      <SelectItem value="Montserrat">Montserrat</SelectItem>
                      <SelectItem value="Poppins">Poppins</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {currentStep === 'features' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Object.entries(data.features).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h3 className="font-medium capitalize">
                          {key.replace(/([A-Z])/g, ' $1').trim()}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {key === 'inventory' && 'Track stock levels and manage inventory'}
                          {key === 'analytics' && 'Advanced analytics and reporting'}
                          {key === 'multiLocation' && 'Manage multiple store locations'}
                          {key === 'subscriptions' && 'Recurring subscription products'}
                          {key === 'marketplace' && 'Multi-vendor marketplace functionality'}
                          {key === 'mobileApp' && 'Native mobile app for your store'}
                        </p>
                      </div>
                      <Button
                        variant={value ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => updateData('features', key, !value)}
                      >
                        {value ? 'Enabled' : 'Disabled'}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentStep === 'review' && (
              <div className="space-y-8">
                {/* Business Information */}
                <div className="bg-muted rounded-lg p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <Building2 className="h-5 w-5 mr-2" />
                    Business Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-muted-foreground">Business Name:</span>
                      <p className="font-medium">{data.business.name}</p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Industry:</span>
                      <p className="font-medium capitalize">{data.business.industry}</p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Subdomain:</span>
                      <p className="font-medium">{data.business.subdomain}.sellaro.com</p>
                    </div>
                    {data.business.domain && (
                      <div>
                        <span className="text-sm text-muted-foreground">Custom Domain:</span>
                        <p className="font-medium">{data.business.domain}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Owner Details */}
                <div className="bg-muted rounded-lg p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <User className="h-5 w-5 mr-2" />
                    Owner Details
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-muted-foreground">Name:</span>
                      <p className="font-medium">{data.owner.name}</p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Email:</span>
                      <p className="font-medium">{data.owner.email}</p>
                    </div>
                  </div>
                </div>

                {/* Store Settings */}
                <div className="bg-muted rounded-lg p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <Settings className="h-5 w-5 mr-2" />
                    Store Settings
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-muted-foreground">Currency:</span>
                      <p className="font-medium">{data.store.currency}</p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Timezone:</span>
                      <p className="font-medium">{data.store.timezone}</p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Language:</span>
                      <p className="font-medium">{data.store.locale}</p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Business Type:</span>
                      <p className="font-medium capitalize">{data.store.businessType}</p>
                    </div>
                  </div>
                </div>

                {/* Features */}
                <div className="bg-muted rounded-lg p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <Sparkles className="h-5 w-5 mr-2" />
                    Features
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {Object.entries(data.features)
                      .filter(([, enabled]) => enabled)
                      .map(([feature]) => (
                        <div key={feature} className="flex items-center">
                          <CheckCircle className="h-4 w-4 text-primary mr-2" />
                          <span className="text-sm capitalize">
                            {feature.replace(/([A-Z])/g, ' $1').trim()}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Navigation */}
        <Card className="mt-8 bg-card backdrop-blur-sm border-0 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={handlePrevious}
                disabled={isFirstStep}
                className="px-6 py-3 shadow-md hover:shadow-lg transition-all duration-200"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Previous
              </Button>
              
              <div className="flex-1 mx-8">
                {error && (
                  <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-center">
                    <p className="text-destructive text-sm font-medium">{error}</p>
                  </div>
                )}
              </div>
              
              {isLastStep ? (
                <Button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="px-8 py-3 shadow-md hover:shadow-lg transition-all duration-200"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating Store...
                    </>
                  ) : (
                    'Create Store'
                  )}
                </Button>
              ) : (
                <Button
                  onClick={handleNext}
                  className="px-6 py-3 shadow-md hover:shadow-lg transition-all duration-200"
                >
                  Next
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
  }