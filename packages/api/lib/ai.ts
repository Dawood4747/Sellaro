import OpenAI from 'openai'

// Lazy initialize OpenAI client only when needed to avoid crashing when OPENAI_API_KEY is not set
let _openai: OpenAI | null = null
function getOpenAI(): OpenAI {
  if (!_openai) {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      // Do not initialize when missing credentials; callers should handle this gracefully
      throw new Error('OPENAI_API_KEY is not configured')
    }
    _openai = new OpenAI({ apiKey })
  }
  return _openai
}

export interface ProductAIData {
  title: string
  category?: string
  features?: string[]
  targetAudience?: string
  brand?: string
  price?: number
}

export interface AIGeneratedContent {
  description: string
  shortDescription: string
  seoTitle: string
  seoDescription: string
  tags: string[]
}

export class AIService {
  /**
   * Generate product description using AI
   */
  async generateProductDescription(
    productData: ProductAIData
  ): Promise<string> {
    try {
      const prompt = this.buildDescriptionPrompt(productData)
      
      const completion = await getOpenAI().chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an expert e-commerce copywriter. Generate compelling, detailed product descriptions that highlight benefits and features while being engaging and persuasive.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7,
      })

      return completion.choices[0]?.message?.content || ''
    } catch (error) {
      console.error('Error generating product description:', error)
      throw new Error('Failed to generate product description')
    }
  }

  /**
   * Generate short product description
   */
  async generateShortDescription(
    productData: ProductAIData
  ): Promise<string> {
    try {
      const prompt = `Create a concise, compelling 1-2 sentence product summary for: ${productData.title}${productData.category ? ` in ${productData.category}` : ''}. Focus on the key benefit and appeal.`
      
      const completion = await getOpenAI().chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an expert copywriter. Create short, punchy product summaries that capture attention and highlight the main value proposition.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 100,
        temperature: 0.7,
      })

      return completion.choices[0]?.message?.content || ''
    } catch (error) {
      console.error('Error generating short description:', error)
      throw new Error('Failed to generate short description')
    }
  }

  /**
   * Generate SEO-optimized title
   */
  async generateSEOTitle(
    productData: ProductAIData
  ): Promise<string> {
    try {
      const prompt = `Create an SEO-optimized title (under 60 characters) for: ${productData.title}${productData.category ? ` in ${productData.category}` : ''}. Include relevant keywords while keeping it natural and compelling.`
      
      const completion = await getOpenAI().chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an SEO expert. Create titles that are keyword-rich, under 60 characters, and compelling for search engines and users.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 50,
        temperature: 0.5,
      })

      return completion.choices[0]?.message?.content || productData.title
    } catch (error) {
      console.error('Error generating SEO title:', error)
      return productData.title // Fallback to original title
    }
  }

  /**
   * Generate SEO meta description
   */
  async generateSEODescription(
    productData: ProductAIData
  ): Promise<string> {
    try {
      const prompt = `Create an SEO meta description (under 160 characters) for: ${productData.title}${productData.category ? ` in ${productData.category}` : ''}. Include key benefits and a call to action.`
      
      const completion = await getOpenAI().chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an SEO expert. Create meta descriptions under 160 characters that are compelling, include key benefits, and encourage clicks.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 100,
        temperature: 0.5,
      })

      return completion.choices[0]?.message?.content || ''
    } catch (error) {
      console.error('Error generating SEO description:', error)
      throw new Error('Failed to generate SEO description')
    }
  }

  /**
   * Generate relevant tags for the product
   */
  async generateTags(
    productData: ProductAIData
  ): Promise<string[]> {
    try {
      const prompt = `Generate 5-8 relevant tags/keywords for: ${productData.title}${productData.category ? ` in ${productData.category}` : ''}. Return as comma-separated values.`
      
      const completion = await getOpenAI().chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a marketing expert. Generate relevant, searchable tags that customers would use to find this product. Return only comma-separated tags.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 100,
        temperature: 0.5,
      })

      const tagsString = completion.choices[0]?.message?.content || ''
      return tagsString.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
    } catch (error) {
      console.error('Error generating tags:', error)
      return []
    }
  }

  /**
   * Generate all AI content at once
   */
  async generateAllContent(
    productData: ProductAIData
  ): Promise<AIGeneratedContent> {
    try {
      const [description, shortDescription, seoTitle, seoDescription, tags] = await Promise.all([
        this.generateProductDescription(productData),
        this.generateShortDescription(productData),
        this.generateSEOTitle(productData),
        this.generateSEODescription(productData),
        this.generateTags(productData),
      ])

      return {
        description,
        shortDescription,
        seoTitle,
        seoDescription,
        tags,
      }
    } catch (error) {
      console.error('Error generating AI content:', error)
      throw new Error('Failed to generate AI content')
    }
  }

  /**
   * Build description prompt from product data
   */
  private buildDescriptionPrompt(productData: ProductAIData): string {
    let prompt = `Write a compelling product description for: ${productData.title}`
    
    if (productData.category) {
      prompt += `\nCategory: ${productData.category}`
    }
    
    if (productData.features && productData.features.length > 0) {
      prompt += `\nKey Features: ${productData.features.join(', ')}`
    }
    
    if (productData.targetAudience) {
      prompt += `\nTarget Audience: ${productData.targetAudience}`
    }
    
    if (productData.brand) {
      prompt += `\nBrand: ${productData.brand}`
    }
    
    if (productData.price) {
      prompt += `\nPrice: $${productData.price}`
    }
    
    prompt += '\n\nWrite a detailed, engaging description that highlights benefits, features, and appeals to the target audience. Focus on how this product solves problems or improves the customer\'s life.'
    
    return prompt
  }
}

// Export singleton instance
export const aiService = new AIService()