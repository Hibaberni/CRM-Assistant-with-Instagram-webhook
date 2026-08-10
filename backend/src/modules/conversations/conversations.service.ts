import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { KnowledgeService } from '../ai/knowledge.service';

@Injectable()
export class ConversationsService {
  constructor(private prisma: PrismaService, private knowledge: KnowledgeService) {}

  async findAll(where: any = {}) {
    const [data, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        include: { messages: { take: 1, orderBy: { createdAt: 'desc' } }, assignedTo: { select: { id: true, name: true } } },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.conversation.count({ where }),
    ]);
    return { data, total };
  }

  // ==========================================
  // ROUTE ADMIN : VOIR TOUTES LES CONVERSATIONS
  // ==========================================
  async getAllConversationsAdmin() {
    const conversations = await this.prisma.conversation.findMany({
      include: {
        channel: true,
        organization: { include: { client: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Résoudre les managers (settings.assignedManagerId) en une seule requête
    const managerIds = [
      ...new Set(
        conversations
          .map(c => (c.organization.settings as any)?.assignedManagerId)
          .filter(Boolean) as string[],
      ),
    ];
    const managers = managerIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: managerIds } },
          select: { id: true, name: true },
        })
      : [];
    const managerMap = new Map(managers.map(m => [m.id, m]));

    return conversations.map(conv => ({
      ...conv,
      organization: {
        ...conv.organization,
        manager: managerMap.get((conv.organization.settings as any)?.assignedManagerId) || null,
      },
      lastMessage: conv.messages[0]?.content || null,
      lastMessageAt: conv.messages[0]?.createdAt || null,
    }));
  }

  async findById(id: string) {
    const conv = await this.prisma.conversation.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: 'asc' } }, assignedTo: { select: { id: true, name: true } } } });
    if (!conv) throw new NotFoundException('Conversation not found');
    return conv;
  }

  async updateStatus(id: string, status: string) {
    const updated = await this.prisma.conversation.update({ where: { id }, data: { status } });

    // 🧠 Multi-sources : indexer la conversation résolue comme gold data (Q&R réelles)
    if (['SOLD', 'CLOSED'].includes(status)) {
      this.knowledge.indexConversation(id).catch(e =>
        console.error('❌ Erreur indexation conversation résolue:', e?.message)
      );
    }

    return updated;
  }

  async assign(id: string, userId: string) {
    return this.prisma.conversation.update({ where: { id }, data: { assignedUserId: userId, status: 'ASSIGNED' } });
  }

  async create(data: { organizationId: string; customerName?: string; customerId?: string; platform?: string }) {
    // Trouver ou créer un canal MANUAL pour l'organisation
    const channelId = await this.findOrCreateManualChannel(data.organizationId);
    return this.prisma.conversation.create({
      data: {
        organizationId: data.organizationId,
        customerName: data.customerName || 'Nouveau contact',
        customerId: data.customerId,
        platform: data.platform || 'MANUAL',
        channelId,
        status: 'NEW',
      },
      include: { messages: { take: 1, orderBy: { createdAt: 'desc' } }, assignedTo: { select: { id: true, name: true } } },
    });
  }

  private async findOrCreateManualChannel(orgId: string): Promise<string> {
    const id = orgId || process.env.DEFAULT_ORG_ID;
    if (!id) throw new Error('Organization ID required');
    
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new Error('Organization ' + id + ' not found');
    
    const existing = await this.prisma.channel.findFirst({
      where: { organizationId: id, platform: 'MANUAL' },
    });
    if (existing) return existing.id;
    
    const created = await this.prisma.channel.create({
      data: { platform: 'MANUAL', accountId: 'manual-' + id.substring(0, 8), organizationId: id },
    });
    return created.id;
  }
}
