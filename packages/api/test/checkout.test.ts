import { describe, it, expect, beforeEach, vi } from 'vitest'
import { TRPCError } from '@trpc/server'

// Mock Stripe first
const mockStripe = {
  checkout: {
    sessions: {
      create: vi.fn(),
      retrieve: vi.fn(),
    },
  },
}

vi.mock('stripe', () => {
  return {
    default: class MockStripe {
      constructor() {
        return mockStripe
      }
    },
  }
})

// Mock environment variables
vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_mock_key')

// Import after mocks
import { createTRPCContext } from '../lib/trpc-context'
import { checkoutRouter } from '../routers/checkout'
import { prismaMock } from './setup'

describe('Checkout Router', () => {
  const mockTenantId = 'tenant_123'
  const mockUserId = 'user_123'
  const mockCartId = 'cart_123'
  
  const mockContext = {
    prisma: prismaMock,
    tenant: {
      tenantId: mockTenantId,
    },
    session: {
      user: {
        id: mockUserId,
        email: 'test@example.com',
        tenantId: mockTenantId,
      },
    },
  }

  const mockCart = {
    id: mockCartId,
    tenantId: mockTenantId,
    customerId: mockUserId,
    sessionId: null,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    createdAt: new Date(),
    updatedAt: new Date(),
    items: [
      {
        id: 'item_1',
        cartId: mockCartId,
        productId: 'product_1',
        variantId: null,
        quantity: 2,
        price: 29.99,
        createdAt: new Date(),
        product: {
          id: 'product_1',
          name: 'Test Product',
          description: 'A test product',
          imageUrl: 'https://example.com/image.jpg',
        },
      },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('createSession', () => {
    it('should create a checkout session successfully', async () => {
      const mockSession = {
        id: 'cs_test_123',
        url: 'https://checkout.stripe.com/pay/cs_test_123',
        payment_status: 'unpaid',
        status: 'open',
      }

      prismaMock.cart.findFirst.mockResolvedValue(mockCart)
      mockStripe.checkout.sessions.create.mockResolvedValue(mockSession)

      const caller = checkoutRouter.createCaller(mockContext)
      const result = await caller.createSession({
        cartId: mockCartId,
        successUrl: 'https://example.com/success',
        cancelUrl: 'https://example.com/cancel',
        customerEmail: 'test@example.com',
      })

      expect(result).toEqual({
        sessionId: 'cs_test_123',
        url: 'https://checkout.stripe.com/pay/cs_test_123',
      })

      expect(mockStripe.checkout.sessions.create).toHaveBeenCalledWith({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Test Product',
                description: 'A test product',
                images: ['https://example.com/image.jpg'],
              },
              unit_amount: 2999, // 29.99 * 100
            },
            quantity: 2,
          },
        ],
        mode: 'payment',
        success_url: 'https://example.com/success',
        cancel_url: 'https://example.com/cancel',
        customer_email: 'test@example.com',
        metadata: {
          cartId: mockCartId,
          tenantId: mockTenantId,
        },
        expires_at: expect.any(Number),
      })
    })

    it('should throw error when cart is not found', async () => {
      prismaMock.cart.findFirst.mockResolvedValue(null)

      const caller = checkoutRouter.createCaller(mockContext)
      
      await expect(
        caller.createSession({
          cartId: 'nonexistent_cart',
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        })
      ).rejects.toThrow('Cart not found or empty')
    })

    it('should throw error when cart is empty', async () => {
      const emptyCart = { ...mockCart, items: [] }
      prismaMock.cart.findFirst.mockResolvedValue(emptyCart)

      const caller = checkoutRouter.createCaller(mockContext)
      
      await expect(
        caller.createSession({
          cartId: mockCartId,
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        })
      ).rejects.toThrow('Cart not found or empty')
    })
  })

  describe('getSessionStatus', () => {
    it('should retrieve session status successfully', async () => {
      const mockSession = {
        id: 'cs_test_123',
        status: 'complete',
        payment_status: 'paid',
        customer_email: 'test@example.com',
        amount_total: 5998, // 59.98 * 100
        currency: 'usd',
      }

      mockStripe.checkout.sessions.retrieve.mockResolvedValue(mockSession)

      const caller = checkoutRouter.createCaller(mockContext)
      const result = await caller.getSessionStatus({ sessionId: 'cs_test_123' })

      expect(result).toEqual({
        status: 'complete',
        paymentStatus: 'paid',
        customerEmail: 'test@example.com',
        amountTotal: 5998,
        currency: 'usd',
      })
    })

    it('should throw error when session is not found', async () => {
      mockStripe.checkout.sessions.retrieve.mockRejectedValue(
        new Error('No such checkout session')
      )

      const caller = checkoutRouter.createCaller(mockContext)
      
      await expect(
        caller.getSessionStatus({ sessionId: 'nonexistent_session' })
      ).rejects.toThrow('Checkout session not found')
    })
  })

  describe('handleSuccess', () => {
    it('should handle successful payment and create order', async () => {
      const mockSession = {
        id: 'cs_test_123',
        payment_status: 'paid',
        amount_total: 5998,
        currency: 'usd',
        customer_email: 'test@example.com',
        payment_intent: 'pi_test_123',
        metadata: {
          cartId: mockCartId,
          tenantId: mockTenantId,
        },
      }

      const mockOrder = {
        id: 'order_123',
        tenantId: mockTenantId,
        customerId: mockUserId,
        orderNumber: 'ORD-123456-ABC123',
        status: 'CONFIRMED',
        total: 59.98,
      }

      mockStripe.checkout.sessions.retrieve.mockResolvedValue(mockSession)
      prismaMock.cart.findFirst.mockResolvedValue(mockCart)
      prismaMock.order.create.mockResolvedValue(mockOrder)
      prismaMock.cartItem.deleteMany.mockResolvedValue({ count: 1 })
      prismaMock.cart.delete.mockResolvedValue(mockCart)

      const caller = checkoutRouter.createCaller(mockContext)
      const result = await caller.handleSuccess({ sessionId: 'cs_test_123' })

      expect(result).toEqual({
        orderId: 'order_123',
        status: 'success',
      })

      expect(prismaMock.order.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: mockTenantId,
          customerId: mockUserId,
          status: 'CONFIRMED',
          total: 59.98,
          currency: 'usd',
          paymentStatus: 'PAID',
          fulfillmentStatus: 'UNFULFILLED',
          source: 'STOREFRONT',
        }),
      })

      expect(prismaMock.cartItem.deleteMany).toHaveBeenCalledWith({
        where: { cartId: mockCartId },
      })

      expect(prismaMock.cart.delete).toHaveBeenCalledWith({
        where: { id: mockCartId },
      })
    })

    it('should throw error when payment is not completed', async () => {
      const mockSession = {
        id: 'cs_test_123',
        payment_status: 'unpaid',
        metadata: {
          cartId: mockCartId,
          tenantId: mockTenantId,
        },
      }

      mockStripe.checkout.sessions.retrieve.mockResolvedValue(mockSession)

      const caller = checkoutRouter.createCaller(mockContext)
      
      await expect(
        caller.handleSuccess({ sessionId: 'cs_test_123' })
      ).rejects.toThrow('Payment not completed')
    })

    it('should throw error when session metadata is invalid', async () => {
      const mockSession = {
        id: 'cs_test_123',
        payment_status: 'paid',
        metadata: {}, // Missing cartId and tenantId
      }

      mockStripe.checkout.sessions.retrieve.mockResolvedValue(mockSession)

      const caller = checkoutRouter.createCaller(mockContext)
      
      await expect(
        caller.handleSuccess({ sessionId: 'cs_test_123' })
      ).rejects.toThrow('Invalid session metadata')
    })
  })

  describe('getOrder', () => {
    it('should retrieve order successfully', async () => {
      const mockOrder = {
        id: 'order_123',
        tenantId: mockTenantId,
        customerId: mockUserId,
        orderNumber: 'ORD-123456-ABC123',
        status: 'CONFIRMED',
        total: 59.98,
        currency: 'usd',
        paymentStatus: 'PAID',
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      prismaMock.order.findFirst.mockResolvedValue(mockOrder)

      const caller = checkoutRouter.createCaller(mockContext)
      const result = await caller.getOrder({ orderId: 'order_123' })

      expect(result).toEqual(mockOrder)
      expect(prismaMock.order.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'order_123',
          tenantId: mockTenantId,
          customerId: mockUserId,
        },
      })
    })

    it('should throw error when order is not found', async () => {
      prismaMock.order.findFirst.mockResolvedValue(null)

      const caller = checkoutRouter.createCaller(mockContext)
      
      await expect(
        caller.getOrder({ orderId: 'nonexistent_order' })
      ).rejects.toThrow('Order not found')
    })
  })
})