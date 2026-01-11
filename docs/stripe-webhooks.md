# Stripe Webhook Setup Guide

This guide explains how to set up Stripe webhooks for the multi-tenant e-commerce platform.

## Webhook Endpoints

### Storefront Webhooks
**Endpoint:** `https://your-storefront-domain.com/api/webhooks/stripe`
**Events to subscribe to:**
- `payment_intent.succeeded` - Handles successful payments
- `payment_intent.payment_failed` - Handles failed payments
- `checkout.session.completed` - Handles completed checkout sessions
- `invoice.payment_succeeded` - Handles subscription invoice payments

### Seller Dashboard Connect Webhooks
**Endpoint:** `https://your-seller-dashboard-domain.com/api/webhooks/stripe-connect`
**Events to subscribe to:**
- `account.updated` - Handles Stripe Connect account updates
- `capability.updated` - Handles capability updates for connected accounts
- `person.updated` - Handles person/identity verification updates

## Environment Variables

Add these to your `.env` files:

```bash
# Storefront
STRIPE_WEBHOOK_SECRET="whsec_your_storefront_webhook_secret"

# Seller Dashboard
STRIPE_CONNECT_WEBHOOK_SECRET="whsec_your_connect_webhook_secret"
```

## Setting Up Webhooks in Stripe

### For Storefront
1. Go to Stripe Dashboard → Developers → Webhooks
2. Click "Add endpoint"
3. Enter your storefront webhook URL: `https://your-storefront-domain.com/api/webhooks/stripe`
4. Select the events listed above
5. Copy the webhook signing secret to your environment variables

### For Connect (Seller Dashboard)
1. Go to Stripe Dashboard → Settings → Connect
2. Scroll to "Webhooks" section
3. Click "Add endpoint"
4. Enter your seller dashboard webhook URL: `https://your-seller-dashboard-domain.com/api/webhooks/stripe-connect`
5. Select the Connect events listed above
6. Copy the webhook signing secret to your environment variables

## Webhook Payload Examples

### Payment Intent Succeeded
```json
{
  "id": "evt_1234567890",
  "object": "event",
  "type": "payment_intent.succeeded",
  "data": {
    "object": {
      "id": "pi_1234567890",
      "object": "payment_intent",
      "amount": 2000,
      "currency": "usd",
      "metadata": {
        "orderId": "ord_1234567890",
        "tenantId": "tenant_1234567890"
      },
      "status": "succeeded"
    }
  }
}
```

### Account Updated (Connect)
```json
{
  "id": "evt_1234567890",
  "object": "event",
  "type": "account.updated",
  "data": {
    "object": {
      "id": "acct_1234567890",
      "object": "account",
      "charges_enabled": true,
      "payouts_enabled": true,
      "details_submitted": true
    }
  }
}
```

## Testing Webhooks

### Using Stripe CLI
1. Install Stripe CLI: https://stripe.com/docs/stripe-cli
2. Login: `stripe login`
3. Forward webhooks to localhost:
   ```bash
   # For storefront
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   
   # For Connect (in another terminal)
   stripe listen --forward-to localhost:3001/api/webhooks/stripe-connect
   ```

### Trigger Test Events
```bash
# Trigger a payment intent succeeded event
stripe trigger payment_intent.succeeded

# Trigger an account updated event
stripe trigger account.updated
```

## Error Handling

The webhook handlers include comprehensive error handling:
- Signature verification failures return 400 status
- Processing errors are logged and return 500 status
- Missing metadata is handled gracefully
- Database errors are caught and logged

## Security Considerations

1. **Always verify webhook signatures** using the webhook signing secret
2. **Use HTTPS** for all webhook endpoints in production
3. **Implement idempotency** to handle duplicate events
4. **Log all webhook events** for debugging and audit purposes
5. **Monitor webhook delivery** in the Stripe Dashboard

## Troubleshooting

### Common Issues

1. **Signature verification failed**
   - Ensure webhook secret is correctly copied to environment variables
   - Check that the webhook endpoint URL matches exactly

2. **Webhook endpoint not receiving events**
   - Verify the endpoint URL is accessible from Stripe's servers
   - Check firewall and security settings
   - Ensure HTTPS is used in production

3. **Database errors in webhook handlers**
   - Check database connection settings
   - Verify tenant and order IDs in metadata
   - Check database schema matches code expectations

### Monitoring

- Check Stripe Dashboard → Developers → Webhooks for delivery status
- Monitor application logs for webhook processing errors
- Set up alerts for failed webhook deliveries

## Local Development

For local development, use the Stripe CLI to forward webhooks to your local server. This allows you to test webhook handling without deploying to production.