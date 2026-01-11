'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@ecommerce/ui/components/button'
import { Card } from '@ecommerce/ui/components/card'
import { Input } from '@ecommerce/ui/components/input'
import { Label } from '@ecommerce/ui/components/label'
import { Textarea } from '@ecommerce/ui/components/textarea'
import { Badge } from '@ecommerce/ui/components/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@ecommerce/ui/components/tabs'
import { Separator } from '@ecommerce/ui/components/separator'
import { Loader2, Sparkles, Eye, Save, ArrowLeft, Wand2, Target, DollarSign, Tag } from 'lucide-react'
import { trpc } from '../../../lib/trpc'

interface ProductForm {
  title: string
  category: string
  features: string
  targetAudience: string
  brand: string
  price: string
  description: string
  shortDescription: string
  metaTitle: string
  metaDescription: string
  metaKeywords: string
}

export default function CreateProductPage() {
  const router = useRouter()
  const [form, setForm] = useState<ProductForm>({
    title: '',
    category: '',
    features: '',
    targetAudience: '',
    brand: '',
    price: '',
    description: '',
    shortDescription: '',
    metaTitle: '',
    metaDescription: '',
    metaKeywords: ''
  })
  
  const handleSaveProduct = async () => {
    // Validate required fields
    if (!form.title.trim()) {
      alert('Please enter a product title')
      return
    }
    
    if (!form.category.trim()) {
      alert('Please enter a product category')
      return
    }
    
    if (!form.price || parseFloat(form.price) <= 0) {
      alert('Please enter a valid price')
      return
    }
    
    try {
      const productData = {
        title: form.title.trim(),
        category: form.category.trim(),
        description: form.description.trim() || undefined,
        shortDescription: form.shortDescription.trim() || undefined,
        price: parseFloat(form.price),
        brand: form.brand.trim() || undefined,
        targetAudience: form.targetAudience.trim() || undefined,
        features: form.features.trim() || undefined,
        metaTitle: form.metaTitle.trim() || undefined,
        metaDescription: form.metaDescription.trim() || undefined,
        metaKeywords: form.metaKeywords.trim() || undefined
      }
      
      const result = await createProduct.mutateAsync(productData)
      
      // Show success message and redirect to product list
      alert('Product created successfully!')
      router.push('/products')
      
    } catch (error) {
      console.error('Failed to create product:', error)
      alert('Failed to create product. Please try again.')
    }
  }
  
  const [isGenerating, setIsGenerating] = useState({
    description: false,
    shortDescription: false,
    seo: false,
    all: false
  })
  
  const [activeTab, setActiveTab] = useState('basic')
  
  // AI Generation mutations
  const generateDescription = trpc.product.generateDescription.useMutation()
  const generateShortDescription = trpc.product.generateShortDescription.useMutation()
  const generateSEO = trpc.product.generateSEO.useMutation()
  const generateAllContent = trpc.product.generateAllAIContent.useMutation()
  
  // Product creation mutation
  const createProduct = trpc.product.create.useMutation()
  
  const handleInputChange = (field: keyof ProductForm, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }))
  }
  
  const handleGenerateDescription = async () => {
    if (!form.title) {
      alert('Please enter a product title first')
      return
    }
    
    setIsGenerating(prev => ({ ...prev, description: true }))
    try {
      const result = await generateDescription.mutateAsync({
        title: form.title,
        category: form.category || undefined,
        features: form.features || undefined,
        targetAudience: form.targetAudience || undefined,
        brand: form.brand || undefined,
        price: form.price ? parseFloat(form.price) : undefined
      })
      
      setForm(prev => ({
        ...prev,
        description: result.description,
        shortDescription: result.shortDescription
      }))
    } catch (error) {
      console.error('Failed to generate description:', error)
      alert('Failed to generate description. Please try again.')
    } finally {
      setIsGenerating(prev => ({ ...prev, description: false }))
    }
  }
  
  const handleGenerateShortDescription = async () => {
    if (!form.title) {
      alert('Please enter a product title first')
      return
    }
    
    setIsGenerating(prev => ({ ...prev, shortDescription: true }))
    try {
      const result = await generateShortDescription.mutateAsync({
        title: form.title,
        category: form.category || undefined,
        features: form.features || undefined,
        targetAudience: form.targetAudience || undefined,
        brand: form.brand || undefined,
        price: form.price ? parseFloat(form.price) : undefined
      })
      
      setForm(prev => ({ ...prev, shortDescription: result.shortDescription }))
    } catch (error) {
      console.error('Failed to generate short description:', error)
      alert('Failed to generate short description. Please try again.')
    } finally {
      setIsGenerating(prev => ({ ...prev, shortDescription: false }))
    }
  }
  
  const handleGenerateSEO = async () => {
    if (!form.title) {
      alert('Please enter a product title first')
      return
    }
    
    setIsGenerating(prev => ({ ...prev, seo: true }))
    try {
      const result = await generateSEO.mutateAsync({
        title: form.title,
        category: form.category || undefined,
        features: form.features || undefined,
        targetAudience: form.targetAudience || undefined,
        brand: form.brand || undefined,
        price: form.price ? parseFloat(form.price) : undefined
      })
      
      setForm(prev => ({
        ...prev,
        metaTitle: result.metaTitle,
        metaDescription: result.metaDescription,
        metaKeywords: result.metaKeywords
      }))
    } catch (error) {
      console.error('Failed to generate SEO content:', error)
      alert('Failed to generate SEO content. Please try again.')
    } finally {
      setIsGenerating(prev => ({ ...prev, seo: false }))
    }
  }
  
  const handleGenerateAll = async () => {
    if (!form.title) {
      alert('Please enter a product title first')
      return
    }
    
    setIsGenerating(prev => ({ ...prev, all: true }))
    try {
      const result = await generateAllContent.mutateAsync({
        title: form.title,
        category: form.category || undefined,
        features: form.features || undefined,
        targetAudience: form.targetAudience || undefined,
        brand: form.brand || undefined,
        price: form.price ? parseFloat(form.price) : undefined
      })
      
      setForm(prev => ({
        ...prev,
        description: result.description,
        shortDescription: result.shortDescription,
        metaTitle: result.metaTitle,
        metaDescription: result.metaDescription,
        metaKeywords: result.metaKeywords
      }))
    } catch (error) {
      console.error('Failed to generate all content:', error)
      alert('Failed to generate all content. Please try again.')
    } finally {
      setIsGenerating(prev => ({ ...prev, all: false }))
    }
  }
  
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="flex items-center space-x-2"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Create New Product</h1>
              <p className="text-gray-600 mt-1">Use AI to generate compelling product content</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <Button
              onClick={handleGenerateAll}
              disabled={!form.title || isGenerating.all}
              className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
            >
              {isGenerating.all ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4 mr-2" />
              )}
              Generate All AI Content
            </Button>
            <Button variant="outline" className="flex items-center space-x-2">
              <Eye className="h-4 w-4" />
              <span>Preview</span>
            </Button>
            <Button 
              onClick={handleSaveProduct}
              disabled={createProduct.isPending}
              className="flex items-center space-x-2"
            >
              {createProduct.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Product</span>
            </Button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form */}
          <div className="lg:col-span-2">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="basic">Basic Info</TabsTrigger>
                <TabsTrigger value="content">Content</TabsTrigger>
                <TabsTrigger value="seo">SEO</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
              </TabsList>
              
              {/* Basic Information Tab */}
              <TabsContent value="basic" className="space-y-6">
                <Card className="p-6">
                  <div className="flex items-center space-x-2 mb-6">
                    <Tag className="h-5 w-5 text-blue-600" />
                    <h2 className="text-xl font-semibold">Basic Information</h2>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="md:col-span-2">
                      <Label htmlFor="title">Product Title *</Label>
                      <Input
                        id="title"
                        value={form.title}
                        onChange={(e) => handleInputChange('title', e.target.value)}
                        placeholder="Enter product title"
                        className="mt-1"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="category">Category</Label>
                      <Input
                        id="category"
                        value={form.category}
                        onChange={(e) => handleInputChange('category', e.target.value)}
                        placeholder="e.g., Electronics, Clothing"
                        className="mt-1"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="brand">Brand</Label>
                      <Input
                        id="brand"
                        value={form.brand}
                        onChange={(e) => handleInputChange('brand', e.target.value)}
                        placeholder="Brand name"
                        className="mt-1"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="price">Price</Label>
                      <div className="relative mt-1">
                        <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <Input
                          id="price"
                          type="number"
                          value={form.price}
                          onChange={(e) => handleInputChange('price', e.target.value)}
                          placeholder="0.00"
                          className="pl-10"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <Label htmlFor="targetAudience">Target Audience</Label>
                      <div className="relative mt-1">
                        <Target className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <Input
                          id="targetAudience"
                          value={form.targetAudience}
                          onChange={(e) => handleInputChange('targetAudience', e.target.value)}
                          placeholder="e.g., Young professionals"
                          className="pl-10"
                        />
                      </div>
                    </div>
                    
                    <div className="md:col-span-2">
                      <Label htmlFor="features">Key Features</Label>
                      <Textarea
                        id="features"
                        value={form.features}
                        onChange={(e) => handleInputChange('features', e.target.value)}
                        placeholder="List key features (one per line)"
                        className="mt-1 min-h-[100px]"
                      />
                    </div>
                  </div>
                </Card>
              </TabsContent>
              
              {/* Content Tab */}
              <TabsContent value="content" className="space-y-6">
                <Card className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-2">
                      <Sparkles className="h-5 w-5 text-purple-600" />
                      <h2 className="text-xl font-semibold">Product Content</h2>
                    </div>
                    <Badge variant="secondary" className="bg-purple-100 text-purple-700">
                      AI-Enhanced
                    </Badge>
                  </div>
                  
                  <div className="space-y-6">
                    {/* Product Description */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Label htmlFor="description">Product Description</Label>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleGenerateDescription}
                          disabled={!form.title || isGenerating.description}
                          className="text-purple-600 border-purple-200 hover:bg-purple-50"
                        >
                          {isGenerating.description ? (
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3 mr-1" />
                          )}
                          Generate with AI
                        </Button>
                      </div>
                      <Textarea
                        id="description"
                        value={form.description}
                        onChange={(e) => handleInputChange('description', e.target.value)}
                        placeholder="Detailed product description will be generated here..."
                        className="min-h-[150px]"
                      />
                    </div>
                    
                    {/* Short Description */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Label htmlFor="shortDescription">Short Description</Label>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleGenerateShortDescription}
                          disabled={!form.title || isGenerating.shortDescription}
                          className="text-purple-600 border-purple-200 hover:bg-purple-50"
                        >
                          {isGenerating.shortDescription ? (
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3 mr-1" />
                          )}
                          Generate with AI
                        </Button>
                      </div>
                      <Textarea
                        id="shortDescription"
                        value={form.shortDescription}
                        onChange={(e) => handleInputChange('shortDescription', e.target.value)}
                        placeholder="Brief product summary will be generated here..."
                        className="min-h-[80px]"
                      />
                    </div>
                  </div>
                </Card>
              </TabsContent>
              
              {/* SEO Tab */}
              <TabsContent value="seo" className="space-y-6">
                <Card className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-2">
                      <Target className="h-5 w-5 text-green-600" />
                      <h2 className="text-xl font-semibold">SEO Optimization</h2>
                    </div>
                    <Button
                      size="sm"
                      onClick={handleGenerateSEO}
                      disabled={!form.title || isGenerating.seo}
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      {isGenerating.seo ? (
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3 mr-1" />
                      )}
                      Generate SEO Content
                    </Button>
                  </div>
                  
                  <div className="space-y-6">
                    <div>
                      <Label htmlFor="metaTitle">Meta Title</Label>
                      <Input
                        id="metaTitle"
                        value={form.metaTitle}
                        onChange={(e) => handleInputChange('metaTitle', e.target.value)}
                        placeholder="SEO-optimized title"
                        className="mt-1"
                      />
                      <p className="text-sm text-gray-500 mt-1">
                        {form.metaTitle.length}/60 characters
                      </p>
                    </div>
                    
                    <div>
                      <Label htmlFor="metaDescription">Meta Description</Label>
                      <Textarea
                        id="metaDescription"
                        value={form.metaDescription}
                        onChange={(e) => handleInputChange('metaDescription', e.target.value)}
                        placeholder="SEO-optimized description"
                        className="mt-1 min-h-[80px]"
                      />
                      <p className="text-sm text-gray-500 mt-1">
                        {form.metaDescription.length}/160 characters
                      </p>
                    </div>
                    
                    <div>
                      <Label htmlFor="metaKeywords">Meta Keywords</Label>
                      <Input
                        id="metaKeywords"
                        value={form.metaKeywords}
                        onChange={(e) => handleInputChange('metaKeywords', e.target.value)}
                        placeholder="keyword1, keyword2, keyword3"
                        className="mt-1"
                      />
                    </div>
                  </div>
                </Card>
              </TabsContent>
              
              {/* Preview Tab */}
              <TabsContent value="preview" className="space-y-6">
                <Card className="p-6">
                  <h2 className="text-xl font-semibold mb-6">Product Preview</h2>
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-medium">{form.title || 'Product Title'}</h3>
                      <p className="text-gray-600">{form.shortDescription || 'Short description will appear here...'}</p>
                    </div>
                    <Separator />
                    <div>
                      <h4 className="font-medium mb-2">Description</h4>
                      <p className="text-gray-700 whitespace-pre-wrap">
                        {form.description || 'Product description will appear here...'}
                      </p>
                    </div>
                  </div>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
          
          {/* Sidebar */}
          <div className="space-y-6">
            {/* AI Assistant */}
            <Card className="p-6">
              <div className="flex items-center space-x-2 mb-4">
                <Sparkles className="h-5 w-5 text-purple-600" />
                <h3 className="font-semibold">AI Assistant</h3>
              </div>
              <p className="text-sm text-gray-600 mb-4">
                Let AI help you create compelling product content that converts visitors into customers.
              </p>
              <div className="space-y-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleGenerateDescription}
                  disabled={!form.title || isGenerating.description}
                  className="w-full justify-start"
                >
                  <Sparkles className="h-3 w-3 mr-2" />
                  Generate Description
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleGenerateSEO}
                  disabled={!form.title || isGenerating.seo}
                  className="w-full justify-start"
                >
                  <Target className="h-3 w-3 mr-2" />
                  Generate SEO Content
                </Button>
              </div>
            </Card>
            
            {/* Tips */}
            <Card className="p-6">
              <h3 className="font-semibold mb-4">💡 Pro Tips</h3>
              <ul className="text-sm text-gray-600 space-y-2">
                <li>• Fill in the product title first for better AI results</li>
                <li>• Add specific features to get more detailed descriptions</li>
                <li>• Include target audience for personalized content</li>
                <li>• Use the preview tab to see how your product will look</li>
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}