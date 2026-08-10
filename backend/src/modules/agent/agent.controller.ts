import { Controller, Get, Post, Body, Param, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../../core/prisma/prisma.service';

@UseGuards(AuthGuard('jwt'))
@Controller('agent')
export class AgentController {
  constructor(private prisma: PrismaService) {}

  // ===== STATS PAR UTILISATEUR (données réelles) =====
  @Get('stats/:userId')
  async getAgentStats(@Param('userId') userId: string) {
    // Conversations où l'utilisateur est assigné
    const conversationsHandled = await this.prisma.conversation.count({
      where: { assignedUserId: userId },
    });

    // ✅ Vraies réponses IA envoyées dans SES conversations
    // (le pipeline auto-répond avec type:'AI' → ce sont les "IA acceptées" réelles)
    const aiAccepted = await this.prisma.message.count({
      where: {
        type: 'AI',
        conversation: { assignedUserId: userId },
      },
    });

    // Rejets explicitement logués par cet utilisateur (si un jour il y en a)
    const aiRejected = await this.prisma.actionLog.count({
      where: { action: 'AI_REJECTED', userId },
    });

    const totalSuggestions = aiAccepted + aiRejected;

    return {
      conversationsHandled,
      aiAccepted,
      aiRejected,
      totalSuggestions,
    };
  }

  // ===== ENREGISTRER acceptation/rejet =====
  @Post('log')
  async logAction(@Req() req: any, @Body() data: { action: string; conversationId: string }) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: data.conversationId },
      select: { organizationId: true },
    });
    if (!conv) throw new Error('Conversation introuvable');

    return this.prisma.actionLog.create({
      data: {
        action: data.action, // 'AI_ACCEPTED' ou 'AI_REJECTED'
        userId: req.user?.userId ?? req.user?.sub ?? req.user?.id,
        conversationId: data.conversationId,
        organizationId: conv.organizationId,
        details: { date: new Date().toISOString() },
      },
    });
  }
}
