import { z } from 'zod';
import { router, tenantProcedure } from '../lib/trpc';
import { TRPCError } from '@trpc/server';
import { PromotionEngine, PromotionData, VisualRuleBuilder } from '../lib/promotions';
import { Decimal } from '@prisma/client/runtime/library';

// Validation schemas
const promotionConditionSchema = z.object({
  type: z.enum(['product', 'category', 'cart_total', 'customer_segment', 'date_range', 'shipping_zone', 'quantity']),
  operator: z.enum(['equals', 'not_equals', 'greater_than', 'less_than', 'contains', 'not_contains', 'in', 'not_in']),
  value: z.union([z.string(), z.number(), z.array(z.string()), z.array(z.number())]),
  field: z.string().optional(),
});

const promotionActionSchema = z.object({
  type: z.enum(['percent_off', 'fixed_amount_off', 'free_shipping', 'buy_x_get_y', 'fixed_price']),
  value: z.number(),
  target: z.enum(['product', 'cart', 'shipping']).optional(),
  conditions: z.object({
    buyQuantity: z.number().optional(),
    getQuantity: z.number().optional(),
    getDiscountPercent: z.number().optional(),
  }).optional(),
});

const promotionRuleSchema = z.object({
  conditions: z.array(promotionConditionSchema),
  actions: z.array(promotionActionSchema),
  logic: z.enum(['AND', 'OR']),
});

const createPromotionSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  type: z.enum(['automatic', 'coupon']),
  rules: z.array(promotionRuleSchema),
  priority: z.number().int().min(0).default(0),
  stackable: z.boolean().default(false),
  usageLimit: z.number().int().min(1).optional(),
  startsAt: z.date(),
  endsAt: z.date().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

const updatePromotionSchema = createPromotionSchema.partial();

const evaluateCartSchema = z.object({
  cartId: z.string().optional(),
  items: z.array(z.object({
    productId: z.string(),
    variantId: z.string().optional(),
    quantity: z.number().int().min(1),
    price: z.number().positive(),
  })),
  subtotal: z.number().positive(),
  customerId: z.string().optional(),
  shippingAddress: z.object({
    country: z.string(),
    state: z.string().optional(),
    postalCode: z.string().optional(),
  }).optional(),
});

export const promotionsRouter = router({
  /**
   * List all promotions for the current tenant
   */
  list: tenantProcedure
    .input(z.object({
      status: z.enum(['ACTIVE', 'INACTIVE', 'EXPIRED']).optional(),
      type: z.enum(['automatic', 'coupon']).optional(),
      limit: z.number().int().min(1).max(100).default(20),
      offset: z.number().int().min(0).default(0),
    }).optional())
    .query(async ({ ctx, input }) => {
      const where = {
          tenantId: ctx.tenant.tenantId,
          ...(input?.status && { status: input.status }),
          ...(input?.type && { type: input.type }),
        };

      const [promotions, total] = await Promise.all([
        ctx.prisma.promotion.findMany({
          where,
          orderBy: { priority: 'desc' },
          take: input?.limit || 20,
          skip: input?.offset || 0,
        }),
        ctx.prisma.promotion.count({ where }),
      ]);

      return {
        promotions: promotions.map(promotion => ({
          ...promotion,
          conditions: JSON.parse(promotion.conditions),
          actions: JSON.parse(promotion.actions),
        })),
        total,
        hasMore: (input?.offset || 0) + (input?.limit || 20) < total,
      };
    }),

  /**
   * Get a specific promotion by ID
   */
  getById: tenantProcedure
    .input(z.object({
      id: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const promotion = await ctx.prisma.promotion.findFirst({
        where: {
          id: input.id,
          tenantId: ctx.tenant.tenantId,
        },
      });

      if (!promotion) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Promotion not found',
        });
      }

      return {
        ...promotion,
        conditions: JSON.parse(promotion.conditions),
        actions: JSON.parse(promotion.actions),
      };
    }),

  /**
   * Create a new promotion
   */
  create: tenantProcedure
    .input(createPromotionSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate promotion data
      const promotionData: PromotionData = {
        ...input,
        rules: input.rules,
        usageCount: 0,
        status: input.status as 'ACTIVE' | 'INACTIVE' | 'EXPIRED',
      };

      const validationErrors = PromotionEngine.validatePromotion(promotionData);
      if (validationErrors.length > 0) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Validation errors: ${validationErrors.join(', ')}`,
        });
      }

      // Check for duplicate titles
      const existingPromotion = await ctx.prisma.promotion.findFirst({
        where: {
          tenantId: ctx.tenant.tenantId,
          title: input.title,
        },
      });

      if (existingPromotion) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'A promotion with this title already exists',
        });
      }

      const promotion = await ctx.prisma.promotion.create({
        data: {
          tenantId: ctx.tenant.tenantId,
          title: input.title,
          description: input.description,
          type: input.type,
          value: new Decimal(0), // Will be calculated based on actions
          conditions: JSON.stringify(input.rules.map(rule => rule.conditions)),
          actions: JSON.stringify(input.rules.map(rule => rule.actions)),
          priority: input.priority,
          stackable: input.stackable,
          usageLimit: input.usageLimit,
          usageCount: 0,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          status: input.status,
        },
      });

      return {
        ...promotion,
        conditions: JSON.parse(promotion.conditions),
        actions: JSON.parse(promotion.actions),
      };
    }),

  /**
   * Update an existing promotion
   */
  update: tenantProcedure
    .input(z.object({
      id: z.string(),
      data: updatePromotionSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      // Check if promotion exists
      const existingPromotion = await ctx.prisma.promotion.findFirst({
        where: {
          id: input.id,
          tenantId: ctx.tenant.tenantId,
        },
      });

      if (!existingPromotion) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Promotion not found',
        });
      }

      // Validate updated data if rules are provided
      if (input.data.rules) {
        const promotionData: PromotionData = {
          title: input.data.title || existingPromotion.title,
          description: input.data.description !== undefined ? input.data.description : existingPromotion.description || undefined,
          type: input.data.type || existingPromotion.type as 'automatic' | 'coupon',
          rules: input.data.rules,
          priority: input.data.priority ?? existingPromotion.priority,
          stackable: input.data.stackable ?? existingPromotion.stackable,
          usageLimit: input.data.usageLimit !== undefined ? input.data.usageLimit : existingPromotion.usageLimit || undefined,
          usageCount: existingPromotion.usageCount,
          startsAt: input.data.startsAt || existingPromotion.startsAt,
          endsAt: input.data.endsAt !== undefined ? input.data.endsAt : existingPromotion.endsAt || undefined,
          status: input.data.status || existingPromotion.status as 'ACTIVE' | 'INACTIVE' | 'EXPIRED',
        };

        const validationErrors = PromotionEngine.validatePromotion(promotionData);
        if (validationErrors.length > 0) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Validation errors: ${validationErrors.join(', ')}`,
          });
        }
      }

      const promotion = await ctx.prisma.promotion.update({
        where: { id: input.id },
        data: {
          ...(input.data.title && { title: input.data.title }),
          ...(input.data.description !== undefined && { description: input.data.description }),
          ...(input.data.type && { type: input.data.type }),
          ...(input.data.rules && { 
            conditions: JSON.stringify(input.data.rules.map(rule => rule.conditions)),
            actions: JSON.stringify(input.data.rules.map(rule => rule.actions)),
          }),
          ...(input.data.priority !== undefined && { priority: input.data.priority }),
          ...(input.data.stackable !== undefined && { stackable: input.data.stackable }),
          ...(input.data.usageLimit !== undefined && { usageLimit: input.data.usageLimit }),
          ...(input.data.startsAt && { startsAt: input.data.startsAt }),
          ...(input.data.endsAt !== undefined && { endsAt: input.data.endsAt }),
          ...(input.data.status && { status: input.data.status }),
        },
      });

      return {
        ...promotion,
        conditions: JSON.parse(promotion.conditions),
        actions: JSON.parse(promotion.actions),
      };
    }),

  /**
   * Delete a promotion
   */
  delete: tenantProcedure
    .input(z.object({
      id: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Check if promotion exists
      const existingPromotion = await ctx.prisma.promotion.findFirst({
        where: {
          id: input.id,
          tenantId: ctx.tenant.tenantId,
        },
      });

      if (!existingPromotion) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Promotion not found',
        });
      }

      // Check if promotion has been used
      if (existingPromotion.usageCount > 0) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Cannot delete promotion that has been used',
        });
      }

      await ctx.prisma.promotion.delete({
        where: { id: input.id },
      });

      return { success: true };
    }),

  /**
   * Evaluate cart against active promotions
   */
  evaluateCart: tenantProcedure
    .input(evaluateCartSchema)
    .query(async ({ ctx, input }) => {
      // Get active promotions for the tenant
      const now = new Date();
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
      });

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
      }));

      // Evaluate cart
      const result = PromotionEngine.evaluateCart({
        items: input.items.map(item => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          price: item.price,
        })),
        subtotal: input.subtotal,
        customerId: input.customerId,
        shippingAddress: input.shippingAddress,
      }, promotionData);

      return result;
    }),

  /**
   * Get visual rule builder configuration
   */
  getRuleBuilderConfig: tenantProcedure
    .query(async ({ ctx }) => {
      // Get products and categories for the tenant
      const [products, categories] = await Promise.all([
        ctx.prisma.product.findMany({
          where: {
            tenantId: ctx.tenant.tenantId,
            status: 'ACTIVE',
          },
          select: {
            id: true,
            title: true,
            sku: true,
          },
          orderBy: { title: 'asc' },
        }),
        ctx.prisma.category.findMany({
          where: {
            tenantId: ctx.tenant.tenantId,
          },
          select: {
            id: true,
            name: true,
            slug: true,
          },
          orderBy: { name: 'asc' },
        }),
      ]);

      return {
        conditionTypes: VisualRuleBuilder.getConditionTypes(),
        actionTypes: VisualRuleBuilder.getActionTypes(),
        products: products.map(p => ({ id: p.id, name: p.title, sku: p.sku })),
        categories: categories.map(c => ({ id: c.id, name: c.name, slug: c.slug })),
        shippingZones: [
          { value: 'US', label: 'United States' },
          { value: 'CA', label: 'Canada' },
          { value: 'UK', label: 'United Kingdom' },
          { value: 'EU', label: 'European Union' },
          { value: 'AU', label: 'Australia' },
        ],
      };
    }),

  /**
   * Apply promotion to order (increment usage count)
   */
  applyPromotion: tenantProcedure
    .input(z.object({
      promotionId: z.string(),
      orderId: z.string(),
      discountAmount: z.number().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Check if promotion exists and is active
      const promotion = await ctx.prisma.promotion.findFirst({
        where: {
          id: input.promotionId,
          tenantId: ctx.tenant.tenantId,
          status: 'ACTIVE',
        },
      });

      if (!promotion) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Promotion not found or inactive',
        });
      }

      // Check usage limit
      if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Promotion usage limit reached',
        });
      }

      // Create applied discount record
      const appliedDiscount = await ctx.prisma.appliedDiscount.create({
        data: {
          orderId: input.orderId,
          promotionId: input.promotionId,
          amount: new Decimal(input.discountAmount),
        },
      });

      // Increment usage count
      await ctx.prisma.promotion.update({
        where: { id: input.promotionId },
        data: {
          usageCount: promotion.usageCount + 1,
        },
      });

      return appliedDiscount;
    }),
});