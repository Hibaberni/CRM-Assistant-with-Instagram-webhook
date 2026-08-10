import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@Processor('webhook')
export class WebhookProcessor extends WorkerHost {
  constructor(private ai: AiService, private prisma: PrismaService) {
    super();
  }

  async process(job: Job<{ orgId: string; senderId: string; message: string; platform: string; channelId: string }>): Promise<any> {
    const { orgId, senderId, message, platform } = job.data;

    // Trouver ou créer la conversation
    let conv = await this.prisma.conversation.findFirst({
      where: { organizationId: orgId, externalId: senderId, platform },
    });

    if (!conv) {
      conv = await this.prisma.conversation.create({
        data: {
          organizationId: orgId,
          platform,
          externalId: senderId,
          customerName: senderId,
          status: 'NEW',
          channelId: job.data.channelId,
        },
      });
    }

    // Faire traiter par l'IA
    await this.ai.handleIncomingMessage(conv.id, message);

    return { success: true, conversationId: conv.id };
  }
}
