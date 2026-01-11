import { z } from 'zod'
import { router, tenantProcedure } from '../lib/trpc'
import { TRPCError } from '@trpc/server'
import db from '@ecommerce/database';

// Input validation schemas
const addToCartSchema = z.object({
  productId: z.string().cuid(),
  variantId: z.string().cuid().optional(),
  quantity: z.number().int().positive().max(100),
  sessionId: z.string().optional(), // For guest users
})

const updateCartItemSchema = z.object({
  cartItemId: z.string().cuid(),
  quantity: z.number().int().min(0).max(100), // 0 to remove item
})

const removeFromCartSchema = z.object({
  cartItemId: z.string().cuid(),
})

const getCartSchema = z.object({
  sessionId: z.string().optional(), // For guest users
})

export const cartRouter = router({
  // Get cart items for authenticated user or guest session
  get: tenantProcedure
    .input(getCartSchema)
    .query(async ({ ctx, input }) => {
      const { tenant, session } = ctx
      const user = session?.user
      const { sessionId } = input

      // Build where clause for cart lookup
      const whereClause: any = {
        tenantId: tenant.tenantId,
      }

      if (user) {
        // Authenticated user - get their cart
        whereClause.customerId = user.id
      } else if (sessionId) {
        // Guest user - get cart by session
        whereClause.sessionId = sessionId
        whereClause.customerId = null
      } else {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Either user authentication or sessionId is required',
        })
      }

      const cart = await db.cart.findFirst({
        where: whereClause,
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  title: true,
                  price: true,
                  status: true,
                  images: {
                    take: 1,
                    select: {
                      url: true,
                      altText: true,
                    },
                  },
                },
              },
              variant: {
                select: {
                  id: true,
                  title: true,
                  price: true,
                  attributes: true,
                },
              },
            },
          },
        },
      })

      if (!cart) {
        return {
          id: null,
          items: [],
          itemCount: 0,
          subtotal: 0,
          total: 0,
        }
      }

      // Calculate totals
      const itemCount = cart.items.reduce((sum: number, item) => sum + item.quantity, 0)
      const subtotal = cart.items.reduce((sum: number, item) => {
        const price = item.variant?.price || item.product?.price || 0
        return sum + Number(price) * item.quantity
      }, 0)

      return {
        id: cart.id,
        items: cart.items.filter(item => item.product).map(item => ({
          id: item.id,
          quantity: item.quantity,
          product: {
            id: item.product!.id,
            title: item.product!.title,
            price: Number(item.product!.price),
            status: item.product!.status,
            image: item.product!.images[0] || null,
          },
          variant: item.variant ? {
            id: item.variant.id,
            title: item.variant.title,
            price: Number(item.variant.price),
            attributes: item.variant.attributes,
          } : null,
          lineTotal: Number(item.variant?.price || item.product!.price) * item.quantity,
        })),
        itemCount,
        subtotal,
        total: subtotal, // Will include taxes/shipping in checkout
        updatedAt: cart.updatedAt,
      }
    }),

  // Add item to cart
  addItem: tenantProcedure
    .input(addToCartSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenant, session } = ctx
      const user = session?.user
      const { productId, variantId, quantity, sessionId } = input

      // Verify product exists and is active
      const product = await db.product.findFirst({
        where: {
          id: productId,
          tenantId: tenant.tenantId,
          status: 'ACTIVE',
        },
        include: {
          variants: variantId ? {
            where: { id: variantId },
          } : false,
        },
      })

      if (!product) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Product not found or not available',
        })
      }

      // If variant specified, verify it exists
      if (variantId && (!product.variants || product.variants.length === 0)) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Product variant not found',
        })
      }

      // Find or create cart
      const cartData: any = {
        tenantId: tenant.tenantId,
      }

      if (user) {
        cartData.customerId = user.id
      } else if (sessionId) {
        cartData.sessionId = sessionId
        cartData.customerId = null
      } else {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Either user authentication or sessionId is required',
        })
      }

      let cart = await db.cart.findFirst({
        where: cartData,
      })

      if (!cart) {
        cart = await db.cart.create({
          data: cartData,
        })
      }

      // Check if item already exists in cart
      const existingItem = await db.cartItem.findFirst({
        where: {
          cartId: cart.id,
          productId,
          variantId: variantId || null,
        },
      })

      if (existingItem) {
        // Update quantity
        const newQuantity = existingItem.quantity + quantity
        if (newQuantity > 100) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Maximum quantity per item is 100',
          })
        }

        await db.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: newQuantity },
        })
      } else {
        // Create new cart item
        const price = variantId && product.variants?.[0]?.price ? product.variants[0].price : product.price;
        await db.cartItem.create({
          data: {
            cartId: cart.id,
            productId,
            variantId: variantId || null,
            quantity,
            price,
          },
        })
      }

      // Update cart timestamp
      await db.cart.update({
        where: { id: cart.id },
        data: { updatedAt: new Date() },
      })

      return { success: true, cartId: cart.id }
    }),

  // Update cart item quantity
  updateItem: tenantProcedure
    .input(updateCartItemSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenant, session } = ctx
        const user = session?.user
      const { cartItemId, quantity } = input

      // Find cart item and verify ownership
      const cartItem = await db.cartItem.findFirst({
        where: {
          id: cartItemId,
          cart: {
            tenantId: tenant.tenantId,
            ...(user ? { customerId: user.id } : { customerId: null }),
          },
        },
        include: {
          cart: true,
        },
      })

      if (!cartItem) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Cart item not found',
        })
      }

      if (quantity === 0) {
        // Remove item
        await db.cartItem.delete({
          where: { id: cartItemId },
        })
      } else {
        // Update quantity
        await db.cartItem.update({
          where: { id: cartItemId },
          data: { quantity },
        })
      }

      // Update cart timestamp
      await db.cart.update({
        where: { id: cartItem.cartId },
        data: { updatedAt: new Date() },
      })

      return { success: true }
    }),

  // Remove item from cart
  removeItem: tenantProcedure
    .input(removeFromCartSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenant, session } = ctx
      const user = session?.user
      const { cartItemId } = input

      // Find cart item and verify ownership
      const cartItem = await db.cartItem.findFirst({
        where: {
          id: cartItemId,
          cart: {
            tenantId: tenant.tenantId,
            ...(user ? { customerId: user.id } : { customerId: null }),
          },
        },
        include: {
          cart: true,
        },
      })

      if (!cartItem) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Cart item not found',
        })
      }

      await db.cartItem.delete({
        where: { id: cartItemId },
      })

      // Update cart timestamp
      await db.cart.update({
        where: { id: cartItem.cartId },
        data: { updatedAt: new Date() },
      })

      return { success: true }
    }),

  // Clear entire cart
  clear: tenantProcedure
    .input(getCartSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenant, session } = ctx
      const user = session?.user
      const { sessionId } = input

      const whereClause: any = {
        tenantId: tenant.tenantId,
      }

      if (user) {
        whereClause.customerId = user.id
      } else if (sessionId) {
        whereClause.sessionId = sessionId
        whereClause.customerId = null
      } else {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Either user authentication or sessionId is required',
        })
      }

      const cart = await db.cart.findFirst({
        where: whereClause,
      })

      if (cart) {
        await db.cartItem.deleteMany({
          where: { cartId: cart.id },
        })

        await db.cart.update({
          where: { id: cart.id },
          data: { updatedAt: new Date() },
        })
      }

      return { success: true }
    }),

  // Merge guest cart with user cart on login
  merge: tenantProcedure
    .input(z.object({ guestSessionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { tenant, session } = ctx
      const user = session?.user
      const { guestSessionId } = input

      if (!user) {
        throw new TRPCError({
          code: 'UNAUTHORIZED',
          message: 'User must be authenticated to merge carts',
        })
      }

      // Find guest cart
      const guestCart = await db.cart.findFirst({
        where: {
          tenantId: tenant.tenantId,
          sessionId: guestSessionId,
          customerId: null,
        },
        include: {
          items: true,
        },
      })

      if (!guestCart || guestCart.items.length === 0) {
        return { success: true, merged: 0 }
      }

      // Find or create user cart
      let userCart = await db.cart.findFirst({
        where: {
          tenantId: tenant.tenantId,
          customerId: user.id,
        },
      })

      if (!userCart) {
        userCart = await db.cart.create({
          data: {
            tenantId: tenant.tenantId,
            customerId: user.id,
          },
        })
      }

      let mergedCount = 0

      // Merge items from guest cart to user cart
      for (const guestItem of guestCart.items) {
        const existingItem = await db.cartItem.findFirst({
          where: {
            cartId: userCart.id,
            productId: guestItem.productId,
            variantId: guestItem.variantId,
          },
        })

        if (existingItem) {
          // Update quantity (max 100)
          const newQuantity = Math.min(existingItem.quantity + guestItem.quantity, 100)
          await db.cartItem.update({
            where: { id: existingItem.id },
            data: { quantity: newQuantity },
          })
        } else {
          // Create new item in user cart
          await db.cartItem.create({
            data: {
              cartId: userCart.id,
              productId: guestItem.productId,
              variantId: guestItem.variantId || null,
              quantity: guestItem.quantity,
              price: guestItem.price,
            },
          })
        }
        mergedCount++
      }

      // Delete guest cart
      await db.cartItem.deleteMany({
        where: { cartId: guestCart.id },
      })
      await db.cart.delete({
        where: { id: guestCart.id },
      })

      // Update user cart timestamp
      await db.cart.update({
        where: { id: userCart.id },
        data: { updatedAt: new Date() },
      })

      return { success: true, merged: mergedCount }
    }),
})