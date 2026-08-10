import { Injectable, Logger } from '@nestjs/common';
import { createHmac } from 'crypto';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AiService } from '../../ai/ai.service';
import { ConversationsGateway } from '../../conversations/conversations.gateway';

const GRAPH_URL = 'https://graph.facebook.com/v25.0';

@Injectable()
export class InstagramService {
  private readonly logger = new Logger(InstagramService.name);

  constructor(
    private prisma: PrismaService,
    private ai: AiService,
    private gateway: ConversationsGateway,
  ) {
    const token = process.env.INSTAGRAM_PAGE_ACCESS_TOKEN || '';
    this.logger.log(`🔑 Token chargé: "${token.substring(0, 20)}...${token.substring(token.length - 10)}" (longueur: ${token.length})`);
  }

  private get cfg() {
    return {
      appSecret: process.env.INSTAGRAM_APP_SECRET || process.env.META_APP_SECRET || '',
      igId: process.env.INSTAGRAM_IG_ID || '',
      pageId: process.env.INSTAGRAM_PAGE_ID || '',          // ← AJOUTÉ
      pageToken: process.env.INSTAGRAM_PAGE_ACCESS_TOKEN || '',
      orgId: process.env.INSTAGRAM_ORGANIZATION_ID || '',
    };
  }

  // ===== 1) Vérifier la signature =====
  verifySignature(signature: string, rawBody: Buffer): boolean {
    if (!signature || !this.cfg.appSecret) return false;
    const expected =
      'sha256=' + createHmac('sha256', this.cfg.appSecret).update(rawBody).digest('hex');
    return signature === expected;
  }

  // ===== 2) Traiter le payload reçu =====
  async handleWebhookEvent(payload: any) {
    if (payload?.object !== 'instagram') return;
    const entries = payload?.entry || [];
    for (const entry of entries) {
      const messaging = entry?.messaging || [];
      for (const event of messaging) {
        try {
          await this.processEvent(event);
        } catch (e: any) {
          this.logger.error('❌ Erreur traitement événement Instagram:', e?.message);
        }
      }
    }
  }

  private async processEvent(event: any) {
    const senderId = event?.sender?.id;
    const msg = event?.message;
    if (!senderId || !msg || msg.is_echo) return;
    const text = msg.text;
    if (!text) return;

    const channel = await this.getOrCreateChannel();
    const conv = await this.getOrCreateConversation(channel.id, senderId);
    this.logger.log(`📩 Message Instagram de ${senderId}: ${text.substring(0, 50)}`);

    const startedAt = new Date();
    await this.ai.handleIncomingMessage(conv.id, text);

    const reply = await this.prisma.message.findFirst({
      where: { conversationId: conv.id, role: 'ASSISTANT', createdAt: { gte: startedAt } },
      orderBy: { createdAt: 'desc' },
    });
    if (reply) {
      await this.sendMessage(senderId, reply.content);
    }
  }

  // ===== 3) Canal Instagram =====
  private async getOrCreateChannel() {
    const accountId = this.cfg.igId;
    let channel = await this.prisma.channel.findFirst({
      where: { platform: 'INSTAGRAM', accountId },
    });
    if (!channel) {
      channel = await this.prisma.channel.create({
        data: {
          platform: 'INSTAGRAM',
          accountId,
          organizationId: this.cfg.orgId,
        },
      });
    }
    return channel;
  }

  // ===== 4) Conversation du client =====
 private async getOrCreateConversation(channelId: string, senderId: string) {
    let conv = await this.prisma.conversation.findFirst({
      where: { channelId, OR: [{ customerId: senderId }, { externalId: senderId }] },
    });
    if (!conv) {
      // Récupérer le nom d'utilisateur Instagram
      let customerName = senderId;
      try {
        const res = await fetch(
          `${GRAPH_URL}/${senderId}?fields=username,name&access_token=${this.cfg.pageToken}`
        );
        const data: any = await res.json();
        customerName = data.username || data.name || senderId;
        this.logger.log(`👤 Username Instagram: ${customerName}`);
      } catch (e) {
        this.logger.warn('⚠️ Impossible de récupérer le username Instagram');
      }

      conv = await this.prisma.conversation.create({
        data: {
          platform: 'INSTAGRAM',
          channelId,
          customerId: senderId,
          externalId: senderId,
          customerName,  // ← Maintenant c'est le vrai username
          status: 'NEW',
          organizationId: this.cfg.orgId,
        },
      });
      this.gateway.emitNewMessage(this.cfg.orgId, conv as any);
    }
    return conv;
  }

  // ===== 5) Envoyer une réponse à Instagram =====
  async sendMessage(recipientId: string, text: string) {
    this.logger.log(`📤 Envoi à ${recipientId} via PAGE_ID: ${this.cfg.pageId}`);
    
    const params = new URLSearchParams({
      recipient: JSON.stringify({ id: recipientId }),
      message: JSON.stringify({ text }),
      access_token: this.cfg.pageToken,
    });
    
    // ⚠️ FIX : utiliser pageId (1306274309228341) au lieu de igId (17841440862734813)
    const res = await fetch(`${GRAPH_URL}/${this.cfg.pageId}/messages`, {
      method: 'POST',
      body: params,
    });
    const data: any = await res.json();
    if (!res.ok) this.logger.warn('⚠️ Erreur envoi Instagram:', data);
    else this.logger.log('✅ Message envoyé avec succès !');
    return data;
  }
}
