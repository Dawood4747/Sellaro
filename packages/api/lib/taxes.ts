import { Decimal } from '@prisma/client/runtime/library'

export interface TaxCalculation {
  subtotal: number
  taxRate: number
  taxAmount: number
  total: number
}

export interface Address {
  country: string
  state?: string
  city?: string
  postalCode?: string
}

// Default tax rates by country/state (simplified for demo)
const TAX_RATES: Record<string, Record<string, number>> = {
  US: {
    'CA': 0.0725, // California
    'NY': 0.08,    // New York
    'TX': 0.0625,  // Texas
    'FL': 0.06,    // Florida
    'DEFAULT': 0.05, // Default US rate
  },
  CA: {
    'ON': 0.13,    // Ontario
    'BC': 0.12,    // British Columbia
    'QC': 0.14975, // Quebec
    'DEFAULT': 0.05, // Default Canada rate
  },
  UK: {
    'DEFAULT': 0.20, // VAT
  },
  EU: {
    'DEFAULT': 0.19, // Standard EU VAT
  },
}

export function calculateTax(subtotal: number, shippingAddress: Address): TaxCalculation {
  const countryRates = TAX_RATES[shippingAddress.country]
  let taxRate = 0

  if (countryRates) {
    if (shippingAddress.state && countryRates[shippingAddress.state]) {
      taxRate = countryRates[shippingAddress.state]
    } else {
      taxRate = countryRates.DEFAULT || 0
    }
  } else {
    // Default tax rate for countries not in our database
    taxRate = 0.05 // 5% default
  }

  const taxAmount = subtotal * taxRate
  const total = subtotal + taxAmount

  return {
    subtotal,
    taxRate,
    taxAmount: Number(taxAmount.toFixed(2)),
    total: Number(total.toFixed(2)),
  }
}

export function getTaxRateForAddress(shippingAddress: Address): number {
  const countryRates = TAX_RATES[shippingAddress.country]
  
  if (countryRates) {
    if (shippingAddress.state && countryRates[shippingAddress.state]) {
      return countryRates[shippingAddress.state]
    } else {
      return countryRates.DEFAULT || 0
    }
  }
  
  return 0.05 // 5% default
}