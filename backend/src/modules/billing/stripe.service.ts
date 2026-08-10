import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';

@Injectable()
export class StripeService {
  private stripe: Stripe;

  constructor() {
    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', { apiVersion: '2025-02-24.acacia' as any });
  }

  async createCheckoutSession(price: number, planName: string, orgId: string): Promise<string> {
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'eur',
          product_data: { name: `Forfait ${planName}` },
          unit_amount: Math.round(price * 100), // Stripe utilise les centimes
        },
        quantity: 1,
      }],
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:5174'}/billing?success=true&plan=${planName}&orgId=${orgId}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5174'}/billing?canceled=true`,
      metadata: { orgId, planName },
    });
    return session.url as string;
  }
}
