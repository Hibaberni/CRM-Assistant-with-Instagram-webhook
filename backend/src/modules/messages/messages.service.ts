import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ConversationsGateway } from '../conversations/conversations.gateway';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService, private gateway: ConversationsGateway) {}

  async send(data: { content: string; role: string; type: string; conversationId: string }) {
    const msg = await this.prisma.message.create({ data });
    const conv = await this.prisma.conversation.findUnique({ where: { id: data.conversationId }, select: { organizationId: true } });
    if (conv) this.gateway.emitNewMessage(conv.organizationId, msg);
    // Déclencher l'IA pour répondre automatiquement (fire-and-forget)
    fetch('http://localhost:3000/api/ai/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: data.conversationId, message: data.content }),
    }).catch(() => {});
    return msg;
  }

  async findByConversation(conversationId: string) {
    return this.prisma.message.findMany({ where: { conversationId }, orderBy: { createdAt: 'asc' } });
  }
}
