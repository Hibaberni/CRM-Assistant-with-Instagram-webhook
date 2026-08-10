import { Controller, Get, Post, Param, Body, Headers, Req } from '@nestjs/common';
import { BillingService } from './billing.service';
import { Public } from '../../common/decorators/is-public.decorator';
import { StripeService } from './stripe.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import Stripe from 'stripe';

@Controller('billing')
export class BillingController {
  constructor(private billing: BillingService, private prisma: PrismaService, private stripeService: StripeService) {}

  @Get('plans')
  getPlans() { return this.billing.getDefaultPlans(); }

  @Get('usage/:orgId')
  async getUsage(@Param('orgId') orgId: string) {
    return this.billing.getMonthlyUsage(orgId);
  }

  @Post('plan/:orgId')
  async setPlan(@Param('orgId') orgId: string, @Body('planId') planId: string) {
    return this.billing.setPlan(orgId, planId);
  }

  @Get('history/:orgId')
  async getHistory(@Param('orgId') orgId: string) {
    // Relevé des 12 derniers mois
    const results: { month: string; wordsUsed: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const startOfMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      const messages = await this.prisma.message.findMany({
        where: {
          conversation: { organizationId: orgId },
          createdAt: { gte: startOfMonth, lte: endOfMonth },
        },
      });
      const wordsUsed = messages.reduce((sum, m) => sum + this.billing.countWords(m.content), 0);
      results.push({ month, wordsUsed });
    }
    return results;
  }

  @Post('checkout/:orgId')
  async checkout(@Param('orgId') orgId: string, @Body('planId') planId: string) {
    const plans = this.billing.getDefaultPlans();
    const plan = plans.find(p => p.id === planId);
    if (!plan) throw new Error('Forfait introuvable');
    if (plan.price === 0) {
      await this.billing.setPlan(orgId, planId);
      return { url: null, free: true };
    }
    const url = await this.stripeService.createCheckoutSession(plan.price, plan.name, orgId);
    return { url, free: false };
  }

  @Public() // appelé par Stripe (pas de JWT)
  @Post('webhook')
  async stripeWebhook(@Req() req: any, @Headers('stripe-signature') signature: string) {
    if (!signature) return { error: 'Signature manquante' };
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', { apiVersion: '2025-02-24.acacia' as any });
    try {
      const event = stripe.webhooks.constructEvent(req.rawBody || req.body, signature, process.env.STRIPE_WEBHOOK_SECRET || '');
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as any;
        const { orgId, planName } = session.metadata;
        if (orgId && planName) {
          const plans = this.billing.getDefaultPlans();
          const plan = plans.find(p => p.name === planName);
          if (plan) await this.billing.setPlan(orgId, plan.id);
        }
      }
      return { received: true };
    } catch (err: any) {
      return { error: `Webhook Error: ${err.message}` };
    }
  }

  @Get('all-usage')
  async getAllUsage() {
    const orgs = await this.prisma.organization.findMany();
    const data = await Promise.all(orgs.map(async o => {
      const usage = await this.billing.getMonthlyUsage(o.id);
      return { orgId: o.id, orgName: o.name, ...usage };
    }));
    return data.sort((a, b) => b.wordsUsed - a.wordsUsed);
  }
}
