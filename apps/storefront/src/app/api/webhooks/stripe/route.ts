import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { headers } from 'next/headers'

// For now, we'll create a simple prisma client here since we need to access the database
// In a real implementation, you'd want to share this with the main application
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-08-27.basil',
})

// Helper function to get tenant from metadata
async function getTenantFromMetadata(metadata: Record<string, string>) {
  const tenantId = metadata.tenantId
  if (!tenantId) {
    throw new Error('No tenantId in metadata')
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
  })

  if (!tenant) {
    throw new Error('Tenant not found')
  }

  return tenant
}

// Handle payment intent success
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  const { metadata } = paymentIntent
  
  if (!metadata?.orderId) {
    console.error('No orderId in payment intent metadata')
    return
  }

  try {
    // Update order payment status
    await prisma.order.update({
      where: { id: metadata.orderId },
      data: {
        paymentStatus: 'PAID',
        status: 'CONFIRMED',
      },
    })

    // Create payment record
    await prisma.payment.create({
      data: {
        orderId: metadata.orderId,
        amount: paymentIntent.amount / 100, // Convert from cents
        currency: paymentIntent.currency,
        status: 'COMPLETED',
        method: 'STRIPE',
        transactionId: paymentIntent.id,
      },
    })

    console.log(`Payment succeeded for order ${metadata.orderId}`)
  } catch (error) {
    console.error('Failed to handle payment intent success:', error)
    throw error
  }
}

// Handle payment intent failed
async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
  const { metadata } = paymentIntent
  
  if (!metadata?.orderId) {
    console.error('No orderId in payment intent metadata')
    return
  }

  try {
    // Update order payment status
    await prisma.order.update({
      where: { id: metadata.orderId },
      data: {
        paymentStatus: 'FAILED',
        status: 'CANCELLED',
      },
    })

    // Create payment record
    await prisma.payment.create({
      data: {
        orderId: metadata.orderId,
        amount: paymentIntent.amount / 100, // Convert from cents
        currency: paymentIntent.currency,
        status: 'FAILED',
        method: 'STRIPE',
        transactionId: paymentIntent.id,
      },
    })

    console.log(`Payment failed for order ${metadata.orderId}`)
  } catch (error) {
    console.error('Failed to handle payment intent failure:', error)
    throw error
  }
}

// Handle checkout session completed
async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  const { metadata } = session
  
  if (!metadata?.cartId || !metadata?.tenantId) {
    console.error('Missing required metadata in checkout session')
    return
  }

  try {
    // This is handled by the handleSuccess mutation in the checkout router
    // But we can add additional logic here if needed
    console.log(`Checkout session completed: ${session.id}`)
  } catch (error) {
    console.error('Failed to handle checkout session completion:', error)
    throw error
  }
}

// Handle invoice payment succeeded (for subscriptions)
async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
  // Access properties using bracket notation to avoid TypeScript issues
  const subscription = (invoice as any).subscription
  const customer = (invoice as any).customer
  
  if (!subscription) {
    console.log('Invoice payment succeeded but no subscription found')
    return
  }

  try {
    // Handle subscription payment success
    console.log(`Invoice payment succeeded for subscription: ${subscription}`)
  } catch (error) {
    console.error('Failed to handle invoice payment success:', error)
    throw error
  }
}

// Handle account updated (for Connect)
async function handleAccountUpdated(account: Stripe.Account) {
  try {
    // Find tenant by Stripe account ID
    const tenant = await prisma.tenant.findFirst({
      where: { stripeAccountId: account.id },
    })

    if (!tenant) {
      console.log(`No tenant found for Stripe account: ${account.id}`)
      return
    }

    // Update tenant's Stripe Connect status
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        stripeAccountStatus: account.details_submitted ? 'completed' : 'pending',
        stripeChargesEnabled: account.charges_enabled,
        stripePayoutsEnabled: account.payouts_enabled,
        stripeOnboardingCompleted: account.details_submitted && account.charges_enabled,
      },
    })

    console.log(`Updated Stripe Connect status for tenant: ${tenant.id}`)
  } catch (error) {
    console.error('Failed to handle account update:', error)
    throw error
  }
}

// Main webhook handler
export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = headers().get('stripe-signature')

  if (!signature) {
    return NextResponse.json({ error: 'No signature provided' }, { status: 400 })
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err) {
    console.error('Webhook signature verification failed:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent)
        break

      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent)
        break

      case 'checkout.session.completed':
        await handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session)
        break

      case 'invoice.payment_succeeded':
        await handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice)
        break

      case 'account.updated':
        await handleAccountUpdated(event.data.object as Stripe.Account)
        break

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook handler error:', error)
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
  }
}