import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AiService } from './ai.service';
import { KnowledgeService } from './knowledge.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Public } from '../../common/decorators/is-public.decorator';

@Controller('ai')
export class AiController {
  constructor(private ai: AiService, private knowledge: KnowledgeService, private prisma: PrismaService) {}

  @Public() // appelé en interne par messages.service (worker) sans JWT
  @Post('process')
  @ApiExcludeEndpoint()
  async process(@Body() body: { conversationId: string; message: string }) {
    await this.ai.handleIncomingMessage(body.conversationId, body.message);
    return { status: 'processed' };
  }

  @Post('feedback')
  async feedback(@Body() data: { messageId: string; rating: number; comment?: string }) {
    // rating: 1-5 étoiles
    return this.prisma.message.update({
      where: { id: data.messageId },
      data: { metadata: { feedback: { rating: data.rating, comment: data.comment, date: new Date().toISOString() } } },
    });
  }

  @Get('monitor')
  @UseGuards(AuthGuard('jwt'))
  async getMonitorData() {
    // Récupérer les dernières actions IA
    const logs = await this.prisma.actionLog.findMany({
      where: { action: { in: ['AI_RESPONSE', 'AI_NO_CONTEXT', 'AI_ERROR', 'AI_NEGATIVE_SENTIMENT'] } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        conversation: { select: { customerName: true } },
      },
    });

    // Stats globales
    const totalAiMessages = await this.prisma.message.count({
      where: { type: 'AI' },
    });

    const totalConversations = await this.prisma.conversation.count();

    const aiConversations = await this.prisma.conversation.count({
      where: { status: 'AI_IN_PROGRESS' },
    });

    // Compter par organisation (messages count via conversations)
    const orgs = await this.prisma.organization.findMany({
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            conversations: true,
          },
        },
      },
    });

    return {
      logs: logs.map(l => ({
        id: l.id,
        action: l.action,
        details: l.details,
        conversationName: l.conversation?.customerName || 'Inconnu',
        organizationId: l.organizationId,
        createdAt: l.createdAt,
      })),
      stats: {
        totalAiMessages,
        totalConversations,
        aiConversations,
      },
      organizations: orgs.map(o => ({
        id: o.id,
        name: o.name,
        conversations: o._count.conversations,
      })),
    };
  }

  @Post('semantic-search')
  async semanticSearch(@Body() data: { conversationId: string; query: string }) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId: data.conversationId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // Recherche par mots-clés simples
    const keywords = data.query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const scored = messages.map(m => {
      const text = m.content.toLowerCase();
      const score = keywords.reduce((sum, kw) => sum + (text.includes(kw) ? 1 : 0), 0);
      return { ...m, score };
    });

    return scored.sort((a, b) => b.score - a.score).slice(0, 10).filter(m => m.score > 0);
  }

  @Post('suggest')
  async suggestCompletion(@Body() data: { conversationId: string; currentText: string }) {
    const conv = await this.prisma.conversation.findUnique({ where: { id: data.conversationId } });
    if (!conv) return { suggestion: '' };
    const context = await this.knowledge.searchRelevantDocs(conv.organizationId, data.currentText);
    const response = await this.ai.model.invoke([
      {
        role: 'system',
        content: `Tu complètes la phrase de l'agent. Contexte:\n${context}\n\nRÃ©ponds UNIQUEMENT par la suite de la phrase, max 10 mots.`,
      },
      { role: 'user', content: `Phrase actuelle: "${data.currentText}"\nSuite:` },
    ]);
    return { suggestion: response.content.toString().trim() };
  }

  @Post('summarize')
  async summarizeConversation(@Body('conversationId') conversationId: string) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId, type: { not: 'AI_PENDING' } },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
    const history = messages.map(m => `${m.role} (${m.type}): ${m.content}`).join('\n');
    const response = await this.ai.model.invoke([
      {
        role: 'system',
        content:
          'Résume cette conversation en 5-8 phrases en français : client, problème, solutions proposées, prochaine étape.',
      },
      { role: 'user', content: history },
    ]);
    return { summary: response.content.toString() };
  }

  @Get('daily-stats')
  @UseGuards(AuthGuard('jwt'))
  async getDailyStats(@Query('orgId') orgId?: string) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const where: any = {
      type: 'AI',
      createdAt: { gte: thirtyDaysAgo },
    };
    if (orgId) where.conversation = { organizationId: orgId };

    const messages = await this.prisma.message.findMany({
      where,
      select: { createdAt: true, conversationId: true },
      orderBy: { createdAt: 'asc' },
    });

    // Regrouper par jour
    const daily: Record<string, number> = {};
    for (let i = 0; i < 30; i++) {
      const d = new Date(thirtyDaysAgo);
      d.setDate(d.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      daily[key] = 0;
    }
    messages.forEach(m => {
      const key = `${m.createdAt.getFullYear()}-${String(m.createdAt.getMonth() + 1).padStart(2, '0')}-${String(m.createdAt.getDate()).padStart(2, '0')}`;
      if (daily[key] !== undefined) daily[key]++;
    });

    return Object.entries(daily).map(([date, count]) => ({ date, count }));
  }
}