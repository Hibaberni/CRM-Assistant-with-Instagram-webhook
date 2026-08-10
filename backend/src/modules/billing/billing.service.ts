import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';

// Facteur de conversion : 1 mot interne = X mots facturables
const WORD_CONVERSION_RATE = 1.0;

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  constructor(private prisma: PrismaService) {}

  // Compter les mots dans un texte
  countWords(text: string): number {
    const clean = text.replace(/\0/g, '').trim();
    if (!clean) return 0;
    const raw = clean.split(/\s+/).length;
    return Math.ceil(raw * WORD_CONVERSION_RATE);
  }

  // Plans prédéfinis
  getDefaultPlans() {
    return [
      { id: 'free', name: 'Gratuit', price: 0, wordQuota: 10000, overagePricePerWord: 0.01 },
      { id: 'starter', name: 'Starter', price: 29, wordQuota: 50000, overagePricePerWord: 0.008 },
      { id: 'pro', name: 'Professionnel', price: 79, wordQuota: 200000, overagePricePerWord: 0.005 },
      { id: 'enterprise', name: 'Enterprise', price: 199, wordQuota: 1000000, overagePricePerWord: 0.003 },
    ];
  }

  // Récupérer le mois courant au format YYYY-MM
  currentMonth(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  // Obtenir la consommation du mois pour une organisation
  async getMonthlyUsage(orgId: string): Promise<{ month: string; wordsUsed: number; quota: number; percentage: number; overage: number; planName: string }> {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    const settings = (org?.settings || {}) as any;
    const month = this.currentMonth();
    const planId = settings.planId || 'free';
    const plan = this.getDefaultPlans().find(p => p.id === planId) || this.getDefaultPlans()[0];

    // Compter les mots utilisés ce mois-ci
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const messages = await this.prisma.message.findMany({
      where: {
        conversation: { organizationId: orgId },
        createdAt: { gte: startOfMonth },
      },
    });
    const wordsUsed = messages.reduce((sum, m) => sum + this.countWords(m.content), 0);
    const quota = plan.wordQuota;
    const overage = Math.max(0, wordsUsed - quota);
    const percentage = quota > 0 ? Math.round((wordsUsed / quota) * 100) : 100;

    return { month, wordsUsed, quota, percentage, overage, planName: plan.name };
  }

  // Vérifier si le quota est dépassé
  async isQuotaExceeded(orgId: string): Promise<boolean> {
    const usage = await this.getMonthlyUsage(orgId);
    return usage.percentage >= 100;
  }

  // Sauvegarder le forfait d'une organisation
  async setPlan(orgId: string, planId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    const settings = { ...((org?.settings || {}) as any), planId };
    return this.prisma.organization.update({ where: { id: orgId }, data: { settings } });
  }
}
