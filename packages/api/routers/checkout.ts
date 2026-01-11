import { z } from 'zod'
import { TRPCError } from '@trpc/server'
import { router, protectedProcedure, tenantProcedure } from '../lib/trpc'
import Stripe from 'stripe'
import { calculateTax, getTaxRateForAddress } from '../lib/taxes'
import { calculateShipping, calculateTotalWeight, getShippingOptions, getEstimatedDeliveryDays } from '../lib/shipping'
import { PromotionEngine } from '../lib/promotions'

// Function to get Stripe instance
const getStripe = () => {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: '2025-08-27.basil',
  })
}

// Input validation schemas
const createCheckoutSessionSchema = z.object({
  cartId: z.string().min(1),
  successUrl: z.string().url(),
  cancelUrl: z.string().url(),
  customerEmail: z.string().email().optional(),
  shippingAddress: z.object({
    country: z.string().min(2),
    state: z.string().optional(),
    city: z.string().optional(),
    postalCode: z.string().optional(),
    line1: z.string().optional(),
    line2: z.string().optional(),
  }).optional(),
  shippingMethod: z.enum(['standard', 'expedited', 'overnight']).optional(),
})

const webhookEventSchema = z.object({
  type: z.string(),
  data: z.object({
    object: z.any(),
  }),
})

export const checkoutRouter = router({
  // Create Stripe checkout session
  createSession: tenantProcedure
    .input(createCheckoutSessionSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Get cart with items
        const cart = await ctx.prisma.cart.findFirst({
          where: {
            id: input.cartId,
            tenantId: ctx.tenant.tenantId,
          },
          include: {
            items: {
              include: {
                product: true,
                variant: true,
              },
            },
          },
        })

        if (!cart || cart.items.length === 0) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Cart not found or empty',
          })
        }

        // Calculate subtotal
        const subtotal = cart.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)

        // Get active promotions and calculate discounts
        const now = new Date()
        const promotions = await ctx.prisma.promotion.findMany({
          where: {
            tenantId: ctx.tenant.tenantId,
            status: 'ACTIVE',
            startsAt: { lte: now },
            OR: [
              { endsAt: null },
              { endsAt: { gte: now } },
            ],
          },
          orderBy: { priority: 'desc' },
        })

        // Convert to promotion data format
        const promotionData = promotions.map(promotion => ({
          title: promotion.title,
          description: promotion.description || undefined,
          type: promotion.type as 'automatic' | 'coupon',
          rules: JSON.parse(promotion.conditions).map((conditions: any[], index: number) => ({
            conditions,
            actions: JSON.parse(promotion.actions)[index] || [],
            logic: 'AND' as const,
          })),
          priority: promotion.priority,
          stackable: promotion.stackable,
          usageLimit: promotion.usageLimit || undefined,
          usageCount: promotion.usageCount,
          startsAt: promotion.startsAt,
          endsAt: promotion.endsAt || undefined,
          status: promotion.status as 'ACTIVE' | 'INACTIVE' | 'EXPIRED',
        }))

        // Evaluate promotions
        const cartData = {
          items: cart.items
            .filter(item => item.productId !== null) // Filter out items with null productId
            .map(item => ({
              productId: item.productId!, // Now safe to assert as string
              variantId: item.variantId || undefined,
              quantity: item.quantity,
              price: Number(item.price),
            })),
          subtotal: subtotal,
          customerId: cart.customerId || undefined,
          shippingAddress: input.shippingAddress,
        }

        const promotionResult = PromotionEngine.evaluateCart(cartData, promotionData)
        const discountAmount = promotionResult.totalDiscount
        const discountedSubtotal = subtotal - discountAmount

        // Calculate tax if shipping address is provided
        let taxAmount = 0
        let shippingCost = 0
        let totalAmount = discountedSubtotal

        if (input.shippingAddress) {
          // Calculate tax on discounted subtotal
          const taxCalculation = calculateTax(discountedSubtotal, input.shippingAddress)
          taxAmount = taxCalculation.taxAmount

          // Calculate shipping
          const totalWeight = calculateTotalWeight(cart.items.map(item => ({
            weight: undefined, // TODO: Add weight field to product/variant schema
            quantity: item.quantity
          })))
          
          const shippingCalculation = calculateShipping(totalWeight, input.shippingAddress, {
            [input.shippingMethod || 'standard']: true
          })
          shippingCost = shippingCalculation.total

          // Calculate final total
          totalAmount = discountedSubtotal + taxAmount + shippingCost
        }

        // Convert cart items to Stripe line items
        const lineItems = cart.items.map((item) => ({
          price_data: {
            currency: 'usd',
            product_data: {
              name: item.product?.title || 'Unknown Product',
              description: item.product?.description || undefined,
              images: undefined, // TODO: Handle product images properly
            },
            unit_amount: Math.round(Number(item.price) * 100), // Convert to cents
          },
          quantity: item.quantity,
        }))

        // Add discount line item if applicable
        if (discountAmount > 0) {
          lineItems.push({
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Discount',
                description: promotionResult.discounts.map(d => d.description).join(', '),
                images: undefined,
              },
              unit_amount: -Math.round(discountAmount * 100), // Negative amount for discount
            },
            quantity: 1,
          })
        }

        // Add tax line item if applicable
        if (taxAmount > 0) {
          lineItems.push({
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Tax',
                description: 'Sales tax',
                images: undefined,
              },
              unit_amount: Math.round(taxAmount * 100),
            },
            quantity: 1,
          })
        }

        // Add shipping line item if applicable
        if (shippingCost > 0) {
          lineItems.push({
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Shipping',
                description: input.shippingMethod ? `${input.shippingMethod} shipping` : 'Standard shipping',
                images: undefined,
              },
              unit_amount: Math.round(shippingCost * 100),
            },
            quantity: 1,
          })
        }

        // Create Stripe checkout session
        const stripe = getStripe()
        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          line_items: lineItems,
          mode: 'payment',
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          customer_email: input.customerEmail,
          metadata: {
            cartId: cart.id,
            tenantId: ctx.tenant.tenantId,
            taxAmount: taxAmount.toString(),
            shippingCost: shippingCost.toString(),
            shippingMethod: input.shippingMethod || 'standard',
            shippingAddress: input.shippingAddress ? JSON.stringify(input.shippingAddress) : '',
          },
          shipping_address_collection: {
            allowed_countries: ['US', 'CA', 'GB', 'DE', 'FR', 'IT', 'ES', 'AU', 'JP'],
          },
          expires_at: Math.floor(Date.now() / 1000) + (30 * 60), // 30 minutes
        })

        return {
          sessionId: session.id,
          url: session.url,
          breakdown: {
            subtotal: Number(subtotal.toFixed(2)),
            taxAmount: Number(taxAmount.toFixed(2)),
            shippingCost: Number(shippingCost.toFixed(2)),
            total: Number(totalAmount.toFixed(2)),
          }
        }
      } catch (error) {
        console.error('Checkout session creation failed:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create checkout session',
        })
      }
    }),

  // Get checkout session status
  getSessionStatus: tenantProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        const stripe = getStripe()
        const session = await stripe.checkout.sessions.retrieve(input.sessionId)
        
        return {
          status: session.status,
          paymentStatus: session.payment_status,
          customerEmail: session.customer_email,
          amountTotal: session.amount_total,
          currency: session.currency,
        }
      } catch (error) {
        console.error('Failed to retrieve session:', error)
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Checkout session not found',
        })
      }
    }),

  // Handle successful payment (called after successful checkout)
  handleSuccess: tenantProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      try {
        const stripe = getStripe()
        const session = await stripe.checkout.sessions.retrieve(input.sessionId)
        
        if (session.payment_status !== 'paid') {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Payment not completed',
          })
        }

        const cartId = session.metadata?.cartId
        const tenantId = session.metadata?.tenantId
        const taxAmount = parseFloat(session.metadata?.taxAmount || '0')
        const shippingCost = parseFloat(session.metadata?.shippingCost || '0')
        const shippingMethod = session.metadata?.shippingMethod || 'standard'
        const shippingAddress = session.metadata?.shippingAddress ? JSON.parse(session.metadata.shippingAddress) : null

        if (!cartId || !tenantId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Invalid session metadata',
          })
        }

        // Get cart items for order creation
        const cart = await ctx.prisma.cart.findFirst({
          where: {
            id: cartId,
            tenantId: ctx.tenant.tenantId,
          },
          include: {
            items: {
              include: {
                product: true,
                variant: true,
              },
            },
          },
        })

        if (!cart) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Cart not found',
          })
        }

        const subtotal = cart.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)
        const totalAmount = subtotal + taxAmount + shippingCost
        const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`

        // Create order record
        const order = await ctx.prisma.order.create({
          data: {
            tenantId: ctx.tenant.tenantId,
            customerId: ctx.session?.user?.id,
            orderNumber,
            status: 'CONFIRMED',
            subtotal: subtotal,
            taxTotal: taxAmount,
            shippingTotal: shippingCost,
            discountTotal: 0, // TODO: Apply discounts
            total: totalAmount,
            currency: session.currency || 'usd',
            paymentStatus: 'PAID',
            fulfillmentStatus: 'UNFULFILLED',
            source: 'STOREFRONT',
            shippingAddress: shippingAddress ? JSON.stringify(shippingAddress) : JSON.stringify({}),
            billingAddress: JSON.stringify({}), // TODO: Get from session or use shipping address
            notes: `Shipping method: ${shippingMethod}`,
            items: {
              create: cart.items.map((item) => ({
                productId: item.productId,
                variantId: item.variantId,
                quantity: item.quantity,
                price: item.price,
                total: Number(item.price) * item.quantity,
              })),
            },
          },
        })

        // Clear the cart after successful order
        await ctx.prisma.cartItem.deleteMany({
          where: {
            cartId,
          },
        })

        await ctx.prisma.cart.delete({
          where: {
            id: cartId,
          },
        })

        return {
          orderId: order.id,
          status: 'success',
          orderNumber,
        }
      } catch (error) {
        console.error('Failed to handle successful payment:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to process successful payment',
        })
      }
    }),

  // Get order details
  getOrder: protectedProcedure
    .input(z.object({ orderId: z.string() }))
    .query(async ({ input, ctx }) => {
      const order = await ctx.prisma.order.findFirst({
        where: {
          id: input.orderId,
          tenantId: ctx.tenant.tenantId,
          customerId: ctx.session.user.id,
        },
      })

      if (!order) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Order not found',
        })
      }

      return order
    }),

  // Calculate shipping options for a cart
  calculateShipping: tenantProcedure
    .input(z.object({
      cartId: z.string().min(1),
      shippingAddress: z.object({
        country: z.string().min(2),
        state: z.string().optional(),
        city: z.string().optional(),
        postalCode: z.string().optional(),
      }),
    }))
    .query(async ({ input, ctx }) => {
      try {
        // Get cart with items
        const cart = await ctx.prisma.cart.findFirst({
          where: {
            id: input.cartId,
            tenantId: ctx.tenant.tenantId,
          },
          include: {
            items: {
              include: {
                variant: true,
              },
            },
          },
        })

        if (!cart || cart.items.length === 0) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Cart not found or empty',
          })
        }

        // Calculate total weight
        const totalWeight = calculateTotalWeight(cart.items.map(item => ({
          weight: undefined, // TODO: Add weight field to product/variant schema
          quantity: item.quantity
        })))

        // Get available shipping options for the country
        const availableOptions = getShippingOptions(input.shippingAddress.country)

        // Calculate costs for each option
        const shippingOptions = availableOptions.map(option => {
          const calculation = calculateShipping(totalWeight, input.shippingAddress, {
            [option]: true
          })

          return {
            method: option,
            cost: calculation.total,
            estimatedDays: getEstimatedDeliveryDays(option, input.shippingAddress.country),
          }
        })

        return {
          totalWeight: Number(totalWeight.toFixed(2)),
          shippingOptions,
        }
      } catch (error) {
        console.error('Failed to calculate shipping:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to calculate shipping options',
        })
      }
    }),

  // Calculate tax for a cart
  calculateTax: tenantProcedure
    .input(z.object({
      cartId: z.string().min(1),
      shippingAddress: z.object({
        country: z.string().min(2),
        state: z.string().optional(),
        city: z.string().optional(),
        postalCode: z.string().optional(),
      }),
    }))
    .query(async ({ input, ctx }) => {
      try {
        // Get cart with items
        const cart = await ctx.prisma.cart.findFirst({
          where: {
            id: input.cartId,
            tenantId: ctx.tenant.tenantId,
          },
          include: {
            items: true,
          },
        })

        if (!cart || cart.items.length === 0) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Cart not found or empty',
          })
        }

        // Calculate subtotal
        const subtotal = cart.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)

        // Calculate tax
        const taxCalculation = calculateTax(subtotal, input.shippingAddress)

        return {
          subtotal: taxCalculation.subtotal,
          taxRate: taxCalculation.taxRate,
          taxAmount: taxCalculation.taxAmount,
          total: taxCalculation.total,
        }
      } catch (error) {
        console.error('Failed to calculate tax:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to calculate tax',
        })
      }
    }),

  // Webhook handler for Stripe events
  handleWebhook: tenantProcedure
    .input(webhookEventSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { type, data } = input

        switch (type) {
          case 'payment_intent.succeeded':
            // Handle payment success
            const paymentIntent = data.object as any
            if (paymentIntent.metadata?.orderId) {
              await ctx.prisma.order.update({
                where: { id: paymentIntent.metadata.orderId },
                data: {
                  paymentStatus: 'PAID',
                  status: 'CONFIRMED',
                },
              })

              await ctx.prisma.payment.create({
                data: {
                  orderId: paymentIntent.metadata.orderId,
                  amount: paymentIntent.amount / 100,
                  currency: paymentIntent.currency,
                  status: 'COMPLETED',
                  method: 'STRIPE',
                  transactionId: paymentIntent.id,
                },
              })
            }
            break

          case 'payment_intent.payment_failed':
            // Handle payment failure
            const failedPaymentIntent = data.object as any
            if (failedPaymentIntent.metadata?.orderId) {
              await ctx.prisma.order.update({
                where: { id: failedPaymentIntent.metadata.orderId },
                data: {
                  paymentStatus: 'FAILED',
                  status: 'CANCELLED',
                },
              })

              await ctx.prisma.payment.create({
                data: {
                  orderId: failedPaymentIntent.metadata.orderId,
                  amount: failedPaymentIntent.amount / 100,
                  currency: failedPaymentIntent.currency,
                  status: 'FAILED',
                  method: 'STRIPE',
                  transactionId: failedPaymentIntent.id,
                },
              })
            }
            break

          case 'checkout.session.completed':
            // Handle checkout completion
            console.log('Checkout session completed:', data.object.id)
            break

          default:
            console.log(`Unhandled webhook event type: ${type}`)
        }

        return { received: true }
      } catch (error) {
        console.error('Webhook handler error:', error)
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to handle webhook event',
        })
      }
    }),
})