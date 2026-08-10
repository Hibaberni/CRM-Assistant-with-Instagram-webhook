import { Controller, Get, Req, Query, UseGuards, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PrismaService } from '../../core/prisma/prisma.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('dashboard')
export class DashboardController {
  constructor(private prisma: PrismaService) {}

  /**
   * Retourne les IDs des organisations visibles selon le rôle.
   * null = toutes (ADMIN uniquement)
   */
  private async getScopedOrgIds(user: any): Promise<string[] | null> {
    if (user.role === 'ADMIN') return null; // tout

    if (user.role === 'MANAGER') {
      const orgs = await this.prisma.organization.findMany({
        where: { settings: { path: ['assignedManagerId'], equals: user.id } },
        select: { id: true },
      });
      return orgs.map(o => o.id);
    }

    if (user.role === 'CLIENT') {
      const orgs = await this.prisma.organization.findMany({
        where: { OR: [{ clientId: user.id }, { id: user.organizationId }] },
        select: { id: true },
      });
      return orgs.map(o => o.id);
    }

    // AGENT : uniquement son organisation
    return [user.organizationId].filter(Boolean);
  }

  /**
   * Construit le filtre d'org : orgId explicite (vérifié) sinon les orgs du rôle.
   */
  private async buildOrgWhere(user: any, orgId?: string): Promise<any> {
    const scopedIds = await this.getScopedOrgIds(user);

    if (orgId && orgId !== 'all' && orgId !== '') {
      // L'utilisateur demande UN org précis → vérifier qu'il y a droit
      if (scopedIds && !scopedIds.includes(orgId)) throw new UnauthorizedException('Accès refusé');
      return { organizationId: orgId };
    }
    return scopedIds ? { organizationId: { in: scopedIds } } : {};
  }

  @Get('stats')
  async getStats(@Req() req: any, @Query('orgId') orgId?: string) {
    const orgWhere = await this.buildOrgWhere(req.user, orgId);
    const msgWhere = Object.keys(orgWhere).length
      ? { conversation: orgWhere }
      : {};

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalConversations,
      newConversations,
      totalMessages,
      aiMessages,
      recentConversations,
      usersCount,
      channelsCount,
      assigned,
      sold,
      closed,
      openConversations,
    ] = await Promise.all([
      this.prisma.conversation.count({ where: orgWhere }),
      this.prisma.conversation.count({ where: { ...orgWhere, status: 'NEW' } }),
      this.prisma.message.count({ where: msgWhere }),
      this.prisma.message.count({ where: { ...msgWhere, type: 'AI' } }), // ✅ FIX : type 'AI' (pas role 'AI')
      this.prisma.conversation.count({ where: { ...orgWhere, createdAt: { gte: thirtyDaysAgo } } }),
      this.prisma.user.count({ where: { ...orgWhere, isActive: { not: false } } }), // ✅ FIX : seulement les actifs
      this.prisma.channel.count({ where: orgWhere }),
      this.prisma.conversation.count({ where: { ...orgWhere, assignedUserId: { not: null } } }),
      this.prisma.conversation.count({ where: { ...orgWhere, status: 'SOLD' } }),
      this.prisma.conversation.count({ where: { ...orgWhere, status: { in: ['SOLD', 'LOST', 'CLOSED'] } } }),
      this.prisma.conversation.count({ where: { ...orgWhere, status: { in: ['NEW', 'AI_IN_PROGRESS', 'WAITING_CLIENT', 'WAITING_AGENT'] } } }),
    ]);

    // ✅ Documents : seulement les documents importés (pas la gold data conversations)
    const allDocs = await this.prisma.document.findMany({
      select: { metadata: true },
    });
    const docsCount = allDocs.filter(d => (d.metadata as any)?.type !== 'conversation').length;

    return {
      role: req.user.role,
      // Nouveaux noms (Dashboard.tsx)
      totalConversations,
      newConversations,
      totalMessages,
      aiMessages,
      recentConversations,
      aiRate: totalMessages > 0 ? Math.round((aiMessages / totalMessages) * 100) : 0,
      // Alias rétrocompatibles (ManagerDashboard.tsx / ClientDashboardStats.tsx)
      total: totalConversations,
      open: openConversations,
      closed,
      sold,
      aiCount: aiMessages,
      assigned,
      convRate: totalConversations > 0 ? Math.round((sold / totalConversations) * 100) : 0,
      usersCount,
      docsCount,
      channelsCount,
      recentMessages: recentConversations,
    };
  }

  @Get('distribution')
  async getDistribution(@Req() req: any, @Query('orgId') orgId?: string) {
    const orgWhere = await this.buildOrgWhere(req.user, orgId);

    const byStatus = await this.prisma.conversation.groupBy({
      by: ['status'],
      where: orgWhere,
      _count: { _all: true },
    });

    return { byStatus: byStatus.map(s => ({ status: s.status, count: s._count._all })) };
  }

  @Get('recent-activity')
  async getRecentActivity(@Req() req: any, @Query('orgId') orgId?: string) {
    const orgWhere = await this.buildOrgWhere(req.user, orgId);

    const conversations = await this.prisma.conversation.findMany({
      where: orgWhere,
      orderBy: { updatedAt: 'desc' },
      take: 10,
      include: {
        organization: { select: { name: true } },
        messages: { take: 1, orderBy: { createdAt: 'desc' }, select: { content: true, role: true } },
      },
    });

    return conversations.map(c => ({
      id: c.id,
      customerName: c.customerName,
      platform: c.platform,
      status: c.status,
      orgName: c.organization?.name,
      lastMessage: c.messages[0]?.content || '',
      lastMessageRole: c.messages[0]?.role || '',
      updatedAt: c.updatedAt,
    }));
  }
}
