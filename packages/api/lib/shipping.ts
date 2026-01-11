export interface ShippingCalculation {
  baseRate: number
  weightSurcharge: number
  expeditedSurcharge: number
  total: number
}

export interface ShippingAddress {
  country: string
  state?: string
  city?: string
  postalCode?: string
}

export interface ShippingOptions {
  standard?: boolean
  expedited?: boolean
  overnight?: boolean
}

// Base shipping rates by country (in USD)
const BASE_SHIPPING_RATES: Record<string, number> = {
  US: 5.99,
  CA: 9.99,
  UK: 12.99,
  EU: 14.99,
  DEFAULT: 19.99,
}

// Weight surcharges per pound (in USD)
const WEIGHT_SURCHARGES: Record<string, number> = {
  US: 0.50,
  CA: 0.75,
  UK: 1.00,
  EU: 1.00,
  DEFAULT: 1.25,
}

// Expedited shipping multipliers
const EXPEDITED_MULTIPLIERS: Record<string, number> = {
  standard: 1.0,
  expedited: 2.5,
  overnight: 5.0,
}

export function calculateShipping(
  totalWeight: number,
  shippingAddress: ShippingAddress,
  options: ShippingOptions = { standard: true }
): ShippingCalculation {
  const country = shippingAddress.country
  
  // Get base rate for country
  const baseRate = BASE_SHIPPING_RATES[country] || BASE_SHIPPING_RATES.DEFAULT
  
  // Calculate weight surcharge
  const weightRate = WEIGHT_SURCHARGES[country] || WEIGHT_SURCHARGES.DEFAULT
  const weightSurcharge = totalWeight * weightRate
  
  // Determine shipping type
  let shippingType = 'standard'
  if (options.overnight) {
    shippingType = 'overnight'
  } else if (options.expedited) {
    shippingType = 'expedited'
  }
  
  // Calculate expedited surcharge (if applicable)
  const expeditedMultiplier = EXPEDITED_MULTIPLIERS[shippingType as keyof typeof EXPEDITED_MULTIPLIERS] || 1.0
  const expeditedSurcharge = (baseRate + weightSurcharge) * (expeditedMultiplier - 1)
  
  // Calculate total
  const subtotal = baseRate + weightSurcharge + expeditedSurcharge
  const total = Number(subtotal.toFixed(2))
  
  return {
    baseRate: Number(baseRate.toFixed(2)),
    weightSurcharge: Number(weightSurcharge.toFixed(2)),
    expeditedSurcharge: Number(expeditedSurcharge.toFixed(2)),
    total,
  }
}

export function getShippingOptions(country: string): string[] {
  const options = ['standard']
  
  // Most countries support expedited shipping
  if (['US', 'CA', 'UK', 'DE', 'FR', 'AU', 'JP'].includes(country)) {
    options.push('expedited', 'overnight')
  } else {
    options.push('expedited')
  }
  
  return options
}

export function calculateTotalWeight(items: Array<{ weight?: number; quantity: number }>): number {
  return items.reduce((total, item) => {
    const itemWeight = item.weight || 0.5 // Default to 0.5 lbs if weight not specified
    return total + (itemWeight * item.quantity)
  }, 0)
}

export function getEstimatedDeliveryDays(method: string, country: string): number {
  const domesticCountries = ['US', 'CA', 'GB', 'DE', 'FR', 'IT', 'ES', 'AU', 'JP']
  const isDomestic = domesticCountries.includes(country)

  switch (method) {
    case 'overnight':
      return 1
    case 'expedited':
      return isDomestic ? 2 : 5
    case 'standard':
    default:
      return isDomestic ? 5 : 10
  }
}