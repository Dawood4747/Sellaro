import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { headers } from 'next/headers'

// For now, we'll create a simple prisma client here since we need to access the database
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-08-27.basil',
})

// Handle Connect account updates
async function handleAccountUpdated(account: Stripe.Account) {
  try {
    // This would typically update the tenant's Stripe Connect status
    // For now, we'll just log it
    console.log(`Connect account updated: ${account.id}`)
    console.log(`Charges enabled: ${account.charges_enabled}`)
    console.log(`Payouts enabled: ${account.payouts_enabled}`)
    console.log(`Details submitted: ${account.details_submitted}`)
  } catch (error) {
    console.error('Failed to handle account update:', error)
    throw error
  }
}

// Handle capability updates
async function handleCapabilityUpdated(capability: Stripe.Capability) {
  try {
    console.log(`Capability updated: ${capability.id}`)
    console.log(`Status: ${capability.status}`)
    console.log(`Account: ${capability.account}`)
  } catch (error) {
    console.error('Failed to handle capability update:', error)
    throw error
  }
}

// Handle person updates (for identity verification)
async function handlePersonUpdated(person: Stripe.Person) {
  try {
    console.log(`Person updated: ${person.id}`)
    console.log(`Account: ${person.account}`)
    console.log(`Status: ${person.relationship?.owner ? 'owner' : 'representative'}`)
  } catch (error) {
    console.error('Failed to handle person update:', error)
    throw error
  }
}

// Main webhook handler for Connect events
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
      process.env.STRIPE_CONNECT_WEBHOOK_SECRET!
    )
  } catch (err) {
    console.error('Webhook signature verification failed:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  try {
    switch (event.type) {
      case 'account.updated':
        await handleAccountUpdated(event.data.object as Stripe.Account)
        break

      case 'capability.updated':
        await handleCapabilityUpdated(event.data.object as Stripe.Capability)
        break

      case 'person.updated':
        await handlePersonUpdated(event.data.object as Stripe.Person)
        break

      default:
        console.log(`Unhandled Connect event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook handler error:', error)
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
  }
}