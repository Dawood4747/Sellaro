import { Decimal } from '@prisma/client/runtime/library';

export interface PromotionCondition {
  type: 'product' | 'category' | 'cart_total' | 'customer_segment' | 'date_range' | 'shipping_zone' | 'quantity';
  operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'not_contains' | 'in' | 'not_in';
  value: string | number | string[] | number[];
  field?: string; // For complex conditions like product.sku, category.slug, etc.
}

export interface PromotionAction {
  type: 'percent_off' | 'fixed_amount_off' | 'free_shipping' | 'buy_x_get_y' | 'fixed_price';
  value: number;
  target?: 'product' | 'cart' | 'shipping';
  conditions?: {
    buyQuantity?: number;
    getQuantity?: number;
    getDiscountPercent?: number;
  };
}

export interface PromotionRule {
  conditions: PromotionCondition[];
  actions: PromotionAction[];
  logic: 'AND' | 'OR';
}

export interface PromotionData {
  title: string;
  description?: string;
  type: 'automatic' | 'coupon';
  rules: PromotionRule[];
  priority: number;
  stackable: boolean;
  usageLimit?: number;
  usageCount: number;
  startsAt: Date;
  endsAt?: Date;
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED';
}

export interface CartItem {
  productId: string;
  variantId?: string;
  quantity: number;
  price: number;
  categoryIds?: string[];
  weight?: number;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  customerId?: string;
  shippingAddress?: {
    country: string;
    state?: string;
    postalCode?: string;
  };
}

export interface PromotionResult {
  promotionId: string;
  title: string;
  discountAmount: number;
  appliedTo: 'product' | 'cart' | 'shipping';
  affectedItems?: string[]; // productIds or variantIds
  description: string;
}

export interface PromotionEngineResult {
  discounts: PromotionResult[];
  totalDiscount: number;
  newSubtotal: number;
  appliedPromotions: string[];
}

export class PromotionEngine {
  /**
   * Evaluate cart against available promotions and calculate applicable discounts
   */
  static evaluateCart(cart: Cart, promotions: PromotionData[]): PromotionEngineResult {
    const applicablePromotions = this.findApplicablePromotions(cart, promotions);
    const discounts = this.calculateDiscounts(cart, applicablePromotions);
    
    return {
      discounts,
      totalDiscount: discounts.reduce((sum, d) => sum + d.discountAmount, 0),
      newSubtotal: cart.subtotal - discounts.reduce((sum, d) => sum + d.discountAmount, 0),
      appliedPromotions: discounts.map(d => d.promotionId)
    };
  }

  /**
   * Find promotions that match cart conditions
   */
  private static findApplicablePromotions(cart: Cart, promotions: PromotionData[]): PromotionData[] {
    const now = new Date();
    
    return promotions.filter(promotion => {
      // Check basic eligibility
      if (promotion.status !== 'ACTIVE') return false;
      if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) return false;
      if (promotion.startsAt > now) return false;
      if (promotion.endsAt && promotion.endsAt < now) return false;
      
      // Check if promotion rules match cart
      return this.evaluatePromotionRules(cart, promotion.rules);
    });
  }

  /**
   * Evaluate promotion rules against cart
   */
  private static evaluatePromotionRules(cart: Cart, rules: PromotionRule[]): boolean {
    return rules.some(rule => {
      const conditionResults = rule.conditions.map(condition => 
        this.evaluateCondition(cart, condition)
      );
      
      if (rule.logic === 'AND') {
        return conditionResults.every(result => result);
      } else {
        return conditionResults.some(result => result);
      }
    });
  }

  /**
   * Evaluate individual condition
   */
  private static evaluateCondition(cart: Cart, condition: PromotionCondition): boolean {
    switch (condition.type) {
      case 'cart_total':
        return this.evaluateNumericCondition(cart.subtotal, condition);
      
      case 'quantity':
        const totalQuantity = cart.items.reduce((sum, item) => sum + item.quantity, 0);
        return this.evaluateNumericCondition(totalQuantity, condition);
      
      case 'product':
        return this.evaluateProductCondition(cart, condition);
      
      case 'category':
        return this.evaluateCategoryCondition(cart, condition);
      
      case 'date_range':
        return this.evaluateDateRangeCondition(condition);
      
      case 'shipping_zone':
        return this.evaluateShippingZoneCondition(cart, condition);
      
      default:
        return false;
    }
  }

  /**
   * Evaluate numeric conditions
   */
  private static evaluateNumericCondition(value: number, condition: PromotionCondition): boolean {
    const conditionValue = condition.value as number;
    
    switch (condition.operator) {
      case 'equals':
        return value === conditionValue;
      case 'not_equals':
        return value !== conditionValue;
      case 'greater_than':
        return value > conditionValue;
      case 'less_than':
        return value < conditionValue;
      default:
        return false;
    }
  }

  /**
   * Evaluate product conditions
   */
  private static evaluateProductCondition(cart: Cart, condition: PromotionCondition): boolean {
    const hasMatchingProduct = cart.items.some(item => {
      if (condition.field === 'sku') {
        return this.evaluateStringCondition(item.productId, condition);
      }
      // Add more product field evaluations as needed
      return false;
    });
    
    return hasMatchingProduct;
  }

  /**
   * Evaluate category conditions
   */
  private static evaluateCategoryCondition(cart: Cart, condition: PromotionCondition): boolean {
    const hasMatchingCategory = cart.items.some(item => {
      if (!item.categoryIds) return false;
      
      return item.categoryIds.some(categoryId => 
        this.evaluateStringCondition(categoryId, condition)
      );
    });
    
    return hasMatchingCategory;
  }

  /**
   * Evaluate string conditions
   */
  private static evaluateStringCondition(value: string, condition: PromotionCondition): boolean {
    const conditionValue = condition.value as string;
    
    switch (condition.operator) {
      case 'equals':
        return value === conditionValue;
      case 'not_equals':
        return value !== conditionValue;
      case 'contains':
        return value.includes(conditionValue);
      case 'not_contains':
        return !value.includes(conditionValue);
      case 'in':
        return (condition.value as string[]).includes(value);
      case 'not_in':
        return !(condition.value as string[]).includes(value);
      default:
        return false;
    }
  }

  /**
   * Evaluate date range conditions
   */
  private static evaluateDateRangeCondition(condition: PromotionCondition): boolean {
    const now = new Date();
    const [startDate, endDate] = condition.value as string[];
    
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : null;
    
    return now >= start && (!end || now <= end);
  }

  /**
   * Evaluate shipping zone conditions
   */
  private static evaluateShippingZoneCondition(cart: Cart, condition: PromotionCondition): boolean {
    if (!cart.shippingAddress) return false;
    
    const { country, state, postalCode } = cart.shippingAddress;
    const conditionValue = condition.value as string;
    
    switch (condition.field) {
      case 'country':
        return this.evaluateStringCondition(country, { ...condition, value: conditionValue });
      case 'state':
        return state ? this.evaluateStringCondition(state, { ...condition, value: conditionValue }) : false;
      case 'postalCode':
        return postalCode ? this.evaluateStringCondition(postalCode, { ...condition, value: conditionValue }) : false;
      default:
        return false;
    }
  }

  /**
   * Calculate discounts for applicable promotions
   */
  private static calculateDiscounts(cart: Cart, promotions: PromotionData[]): PromotionResult[] {
    const discounts: PromotionResult[] = [];
    let remainingSubtotal = cart.subtotal;
    
    // Sort by priority (higher priority first)
    const sortedPromotions = [...promotions].sort((a, b) => b.priority - a.priority);
    
    for (const promotion of sortedPromotions) {
      // Find the first matching rule
      const matchingRule = promotion.rules.find(rule => 
        this.evaluatePromotionRules(cart, [rule])
      );
      
      if (!matchingRule) continue;
      
      // Calculate discount for each action in the rule
      for (const action of matchingRule.actions) {
        const discount = this.calculateActionDiscount(cart, action, remainingSubtotal, promotion);
        
        if (discount > 0) {
          discounts.push({
            promotionId: promotion.title, // Will be replaced with actual ID
            title: promotion.title,
            discountAmount: discount,
            appliedTo: action.target || 'cart',
            description: promotion.description || `Discount: ${promotion.title}`,
          });
          
          remainingSubtotal -= discount;
          
          // If promotion is not stackable, stop here
          if (!promotion.stackable) break;
        }
      }
      
      // If promotion is not stackable, stop processing further promotions
      if (!promotion.stackable && discounts.length > 0) break;
    }
    
    return discounts;
  }

  /**
   * Calculate discount for a specific action
   */
  private static calculateActionDiscount(
    cart: Cart, 
    action: PromotionAction, 
    subtotal: number,
    promotion: PromotionData
  ): number {
    switch (action.type) {
      case 'percent_off':
        return (subtotal * action.value) / 100;
      
      case 'fixed_amount_off':
        return Math.min(action.value, subtotal); // Don't discount more than subtotal
      
      case 'fixed_price':
        // This would set a fixed price for specific items
        // Implementation depends on business logic
        return 0;
      
      case 'free_shipping':
        // This would be handled by shipping calculation
        return 0;
      
      case 'buy_x_get_y':
        // This would be handled by cart item calculation
        return 0;
      
      default:
        return 0;
    }
  }

  /**
   * Validate promotion data
   */
  static validatePromotion(promotion: Partial<PromotionData>): string[] {
    const errors: string[] = [];
    
    if (!promotion.title || promotion.title.trim().length === 0) {
      errors.push('Title is required');
    }
    
    if (!promotion.type || !['automatic', 'coupon'].includes(promotion.type)) {
      errors.push('Type must be either "automatic" or "coupon"');
    }
    
    if (!promotion.rules || promotion.rules.length === 0) {
      errors.push('At least one rule is required');
    }
    
    if (promotion.priority === undefined || promotion.priority < 0) {
      errors.push('Priority must be a non-negative number');
    }
    
    if (!promotion.startsAt) {
      errors.push('Start date is required');
    }
    
    if (promotion.endsAt && promotion.endsAt < promotion.startsAt!) {
      errors.push('End date must be after start date');
    }
    
    // Validate rules
    promotion.rules?.forEach((rule, ruleIndex) => {
      if (!rule.conditions || rule.conditions.length === 0) {
        errors.push(`Rule ${ruleIndex + 1}: At least one condition is required`);
      }
      
      if (!rule.actions || rule.actions.length === 0) {
        errors.push(`Rule ${ruleIndex + 1}: At least one action is required`);
      }
      
      // Validate conditions
      rule.conditions?.forEach((condition, conditionIndex) => {
        if (!condition.type) {
          errors.push(`Rule ${ruleIndex + 1}, Condition ${conditionIndex + 1}: Type is required`);
        }
        
        if (!condition.operator) {
          errors.push(`Rule ${ruleIndex + 1}, Condition ${conditionIndex + 1}: Operator is required`);
        }
        
        if (condition.value === undefined || condition.value === null) {
          errors.push(`Rule ${ruleIndex + 1}, Condition ${conditionIndex + 1}: Value is required`);
        }
      });
      
      // Validate actions
      rule.actions?.forEach((action, actionIndex) => {
        if (!action.type) {
          errors.push(`Rule ${ruleIndex + 1}, Action ${actionIndex + 1}: Type is required`);
        }
        
        if (action.value === undefined || action.value === null) {
          errors.push(`Rule ${ruleIndex + 1}, Action ${actionIndex + 1}: Value is required`);
        }
      });
    });
    
    return errors;
  }
}

/**
 * Visual Rule Builder Utilities
 */
export class VisualRuleBuilder {
  /**
   * Convert visual rule builder data to promotion rules
   */
  static convertToRules(builderData: any): PromotionRule[] {
    const rules: PromotionRule[] = [];
    
    // This would convert from a visual builder format to our internal format
    // Implementation depends on the specific visual builder UI
    
    return rules;
  }
  
  /**
   * Get available condition types for visual builder
   */
  static getConditionTypes() {
    return [
      { type: 'cart_total', label: 'Cart Total', operators: ['greater_than', 'less_than', 'equals'], inputType: 'number' },
      { type: 'quantity', label: 'Total Quantity', operators: ['greater_than', 'less_than', 'equals'], inputType: 'number' },
      { type: 'product', label: 'Product', operators: ['equals', 'not_equals', 'in', 'not_in'], inputType: 'select' },
      { type: 'category', label: 'Category', operators: ['equals', 'not_equals', 'in', 'not_in'], inputType: 'select' },
      { type: 'date_range', label: 'Date Range', operators: ['equals'], inputType: 'date_range' },
      { type: 'shipping_zone', label: 'Shipping Zone', operators: ['equals', 'not_equals'], inputType: 'select' },
    ];
  }
  
  /**
   * Get available action types for visual builder
   */
  static getActionTypes() {
    return [
      { type: 'percent_off', label: 'Percent Off', target: 'cart', inputType: 'number', unit: '%' },
      { type: 'fixed_amount_off', label: 'Fixed Amount Off', target: 'cart', inputType: 'number', unit: 'currency' },
      { type: 'free_shipping', label: 'Free Shipping', target: 'shipping', inputType: 'none' },
      { type: 'buy_x_get_y', label: 'Buy X Get Y', target: 'product', inputType: 'complex' },
      { type: 'fixed_price', label: 'Fixed Price', target: 'product', inputType: 'number', unit: 'currency' },
    ];
  }
}