import { describe, it, expect, beforeEach, vi } from 'vitest'
import { TRPCError } from '@trpc/server'
import { cartRouter } from '../routers/cart'
import { createTRPCContext } from '../trpc'
import { prismaMock } from './setup'

// Mock database
vi.mock('@sellaro/database', () => ({
  db: prismaMock,
}))

// Mock context
const mockContext = {
  tenant: {
    id: 'tenant-1',
    name: 'Test Tenant',
    domain: 'test.com',
    subdomain: 'test',
  },
  user: {
    id: 'user-1',
    email: 'test@example.com',
    name: 'Test User',
  },
}

const mockGuestContext = {
  tenant: {
    id: 'tenant-1',
    name: 'Test Tenant',
    domain: 'test.com',
    subdomain: 'test',
  },
  user: null,
}

const mockProduct = {
  id: 'product-1',
  tenantId: 'tenant-1',
  sku: 'TEST-SKU',
  title: 'Test Product',
  price: 29.99,
  status: 'ACTIVE',
  variants: [],
}

const mockCart = {
  id: 'cart-1',
  tenantId: 'tenant-1',
  customerId: 'user-1',
  sessionId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  items: [],
}

const mockCartItem = {
  id: 'cart-item-1',
  cartId: 'cart-1',
  productId: 'product-1',
  variantId: null,
  quantity: 2,
  createdAt: new Date(),
  updatedAt: new Date(),
  product: {
    id: 'product-1',
    title: 'Test Product',
    price: 29.99,
    status: 'ACTIVE',
    images: [{
      url: 'https://example.com/image.jpg',
      altText: 'Test Image',
    }],
  },
  variant: null,
}

describe('Cart Router', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('get', () => {
    it('should return empty cart when no cart exists for authenticated user', async () => {
      prismaMock.cart.findFirst.mockResolvedValue(null)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.get({})

      expect(result).toEqual({
        id: null,
        items: [],
        itemCount: 0,
        subtotal: 0,
        total: 0,
      })

      expect(prismaMock.cart.findFirst).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-1',
          customerId: 'user-1',
        },
        include: expect.any(Object),
      })
    })

    it('should return cart with items for authenticated user', async () => {
      const cartWithItems = {
        ...mockCart,
        items: [mockCartItem],
      }
      prismaMock.cart.findFirst.mockResolvedValue(cartWithItems)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.get({})

      expect(result.id).toBe('cart-1')
      expect(result.items).toHaveLength(1)
      expect(result.itemCount).toBe(2)
      expect(result.subtotal).toBe(59.98) // 29.99 * 2
      expect(result.total).toBe(59.98)
    })

    it('should return cart for guest user with sessionId', async () => {
      prismaMock.cart.findFirst.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockGuestContext)
      const result = await caller.get({ sessionId: 'guest-session-1' })

      expect(prismaMock.cart.findFirst).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-1',
          sessionId: 'guest-session-1',
          customerId: null,
        },
        include: expect.any(Object),
      })
    })

    it('should throw error when no user or sessionId provided', async () => {
      const caller = cartRouter.createCaller(mockGuestContext)
      
      await expect(caller.get({})).rejects.toThrow(TRPCError)
    })
  })

  describe('addItem', () => {
    it('should add new item to cart for authenticated user', async () => {
      prismaMock.product.findFirst.mockResolvedValue(mockProduct)
      prismaMock.cart.findFirst.mockResolvedValue(mockCart)
      prismaMock.cartItem.findFirst.mockResolvedValue(null)
      prismaMock.cartItem.create.mockResolvedValue(mockCartItem)
      prismaMock.cart.update.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.addItem({
        productId: 'product-1',
        quantity: 2,
      })

      expect(result.success).toBe(true)
      expect(result.cartId).toBe('cart-1')
      expect(prismaMock.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'product-1',
          tenantId: 'tenant-1',
          status: 'ACTIVE',
        },
        include: { variants: false },
      })
      expect(prismaMock.cartItem.create).toHaveBeenCalledWith({
        data: {
          cartId: 'cart-1',
          productId: 'product-1',
          variantId: undefined,
          quantity: 2,
        },
      })
    })

    it('should update quantity when item already exists in cart', async () => {
      const existingCartItem = { ...mockCartItem, quantity: 1 }
      prismaMock.product.findFirst.mockResolvedValue(mockProduct)
      prismaMock.cart.findFirst.mockResolvedValue(mockCart)
      prismaMock.cartItem.findFirst.mockResolvedValue(existingCartItem)
      prismaMock.cartItem.update.mockResolvedValue({ ...existingCartItem, quantity: 3 })
      prismaMock.cart.update.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.addItem({
        productId: 'product-1',
        quantity: 2,
      })

      expect(result.success).toBe(true)
      expect(prismaMock.cartItem.update).toHaveBeenCalledWith({
        where: { id: 'cart-item-1' },
        data: { quantity: 3 },
      })
    })

    it('should create new cart if none exists', async () => {
      prismaMock.product.findFirst.mockResolvedValue(mockProduct)
      prismaMock.cart.findFirst.mockResolvedValue(null)
      prismaMock.cart.create.mockResolvedValue(mockCart)
      prismaMock.cartItem.findFirst.mockResolvedValue(null)
      prismaMock.cartItem.create.mockResolvedValue(mockCartItem)
      prismaMock.cart.update.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.addItem({
        productId: 'product-1',
        quantity: 2,
      })

      expect(result.success).toBe(true)
      expect(prismaMock.cart.create).toHaveBeenCalledWith({
        data: {
          tenantId: 'tenant-1',
          customerId: 'user-1',
        },
      })
    })

    it('should throw error when product not found', async () => {
      prismaMock.product.findFirst.mockResolvedValue(null)

      const caller = cartRouter.createCaller(mockContext)
      
      await expect(caller.addItem({
        productId: 'product-1',
        quantity: 2,
      })).rejects.toThrow('Product not found or not available')
    })

    it('should throw error when quantity exceeds maximum', async () => {
      const existingCartItem = { ...mockCartItem, quantity: 99 }
      prismaMock.product.findFirst.mockResolvedValue(mockProduct)
      prismaMock.cart.findFirst.mockResolvedValue(mockCart)
      prismaMock.cartItem.findFirst.mockResolvedValue(existingCartItem)

      const caller = cartRouter.createCaller(mockContext)
      
      await expect(caller.addItem({
        productId: 'product-1',
        quantity: 2,
      })).rejects.toThrow('Maximum quantity per item is 100')
    })
  })

  describe('updateItem', () => {
    it('should update cart item quantity', async () => {
      prismaMock.cartItem.findFirst.mockResolvedValue({
        ...mockCartItem,
        cart: mockCart,
      })
      prismaMock.cartItem.update.mockResolvedValue({ ...mockCartItem, quantity: 5 })
      prismaMock.cart.update.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.updateItem({
        cartItemId: 'cart-item-1',
        quantity: 5,
      })

      expect(result.success).toBe(true)
      expect(prismaMock.cartItem.update).toHaveBeenCalledWith({
        where: { id: 'cart-item-1' },
        data: { quantity: 5 },
      })
    })

    it('should remove item when quantity is 0', async () => {
      prismaMock.cartItem.findFirst.mockResolvedValue({
        ...mockCartItem,
        cart: mockCart,
      })
      prismaMock.cartItem.delete.mockResolvedValue(mockCartItem)
      prismaMock.cart.update.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.updateItem({
        cartItemId: 'cart-item-1',
        quantity: 0,
      })

      expect(result.success).toBe(true)
      expect(prismaMock.cartItem.delete).toHaveBeenCalledWith({
        where: { id: 'cart-item-1' },
      })
    })

    it('should throw error when cart item not found', async () => {
      prismaMock.cartItem.findFirst.mockResolvedValue(null)

      const caller = cartRouter.createCaller(mockContext)
      
      await expect(caller.updateItem({
        cartItemId: 'cart-item-1',
        quantity: 5,
      })).rejects.toThrow('Cart item not found')
    })
  })

  describe('removeItem', () => {
    it('should remove cart item', async () => {
      prismaMock.cartItem.findFirst.mockResolvedValue({
        ...mockCartItem,
        cart: mockCart,
      })
      prismaMock.cartItem.delete.mockResolvedValue(mockCartItem)
      prismaMock.cart.update.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.removeItem({
        cartItemId: 'cart-item-1',
      })

      expect(result.success).toBe(true)
      expect(prismaMock.cartItem.delete).toHaveBeenCalledWith({
        where: { id: 'cart-item-1' },
      })
    })

    it('should throw error when cart item not found', async () => {
      vi.mocked(prismaMock.cartItem.findFirst).mockResolvedValue(null)

      const caller = cartRouter.createCaller(mockContext)
      
      await expect(caller.removeItem({
        cartItemId: 'cart-item-1',
      })).rejects.toThrow('Cart item not found')
    })
  })

  describe('clear', () => {
    it('should clear all items from cart', async () => {
      prismaMock.cart.findFirst.mockResolvedValue(mockCart)
      prismaMock.cartItem.deleteMany.mockResolvedValue({ count: 2 })
      prismaMock.cart.update.mockResolvedValue(mockCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.clear({})

      expect(result.success).toBe(true)
      expect(prismaMock.cartItem.deleteMany).toHaveBeenCalledWith({
        where: { cartId: 'cart-1' },
      })
    })

    it('should handle case when no cart exists', async () => {
      prismaMock.cart.findFirst.mockResolvedValue(null)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.clear({})

      expect(result.success).toBe(true)
      expect(prismaMock.cartItem.deleteMany).not.toHaveBeenCalled()
    })
  })

  describe('merge', () => {
    it('should merge guest cart with user cart on login', async () => {
      const guestCart = {
        ...mockCart,
        id: 'guest-cart-1',
        customerId: null,
        sessionId: 'guest-session-1',
        items: [mockCartItem],
      }
      const userCart = {
        ...mockCart,
        id: 'user-cart-1',
        customerId: 'user-1',
        sessionId: null,
      }

      prismaMock.cart.findFirst
        .mockResolvedValueOnce(guestCart) // Guest cart lookup
        .mockResolvedValueOnce(userCart)  // User cart lookup
      prismaMock.cartItem.findFirst.mockResolvedValue(null)
      prismaMock.cartItem.create.mockResolvedValue(mockCartItem)
      prismaMock.cartItem.deleteMany.mockResolvedValue({ count: 1 })
      prismaMock.cart.delete.mockResolvedValue(guestCart)
      prismaMock.cart.update.mockResolvedValue(userCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.merge({
        guestSessionId: 'guest-session-1',
      })

      expect(result.success).toBe(true)
      expect(result.merged).toBe(1)
      expect(prismaMock.cartItem.create).toHaveBeenCalledWith({
        data: {
          cartId: 'user-cart-1',
          productId: 'product-1',
          variantId: null,
          quantity: 2,
        },
      })
      expect(prismaMock.cart.delete).toHaveBeenCalledWith({
        where: { id: 'guest-cart-1' },
      })
    })

    it('should create new user cart if none exists', async () => {
      const guestCart = {
        ...mockCart,
        id: 'guest-cart-1',
        customerId: null,
        sessionId: 'guest-session-1',
        items: [mockCartItem],
      }
      const newUserCart = {
        ...mockCart,
        id: 'new-user-cart-1',
        customerId: 'user-1',
        sessionId: null,
      }

      prismaMock.cart.findFirst
        .mockResolvedValueOnce(guestCart) // Guest cart lookup
        .mockResolvedValueOnce(null)      // User cart lookup (not found)
      prismaMock.cart.create.mockResolvedValue(newUserCart)
      prismaMock.cartItem.findFirst.mockResolvedValue(null)
      prismaMock.cartItem.create.mockResolvedValue(mockCartItem)
      prismaMock.cartItem.deleteMany.mockResolvedValue({ count: 1 })
      prismaMock.cart.delete.mockResolvedValue(guestCart)
      prismaMock.cart.update.mockResolvedValue(newUserCart)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.merge({
        guestSessionId: 'guest-session-1',
      })

      expect(result.success).toBe(true)
      expect(result.merged).toBe(1)
      expect(prismaMock.cart.create).toHaveBeenCalledWith({
        data: {
          tenantId: 'tenant-1',
          customerId: 'user-1',
        },
      })
    })

    it('should handle case when no guest cart exists', async () => {
      vi.mocked(prismaMock.cart.findFirst).mockResolvedValue(null)

      const caller = cartRouter.createCaller(mockContext)
      const result = await caller.merge({
        guestSessionId: 'guest-session-1',
      })

      expect(result.success).toBe(true)
      expect(result.merged).toBe(0)
    })

    it('should throw error when user not authenticated', async () => {
      const caller = cartRouter.createCaller(mockGuestContext)
      
      await expect(caller.merge({
        guestSessionId: 'guest-session-1',
      })).rejects.toThrow('User must be authenticated to merge carts')
    })
  })
})