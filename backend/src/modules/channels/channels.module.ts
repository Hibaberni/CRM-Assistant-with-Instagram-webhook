import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ChannelsController } from './channels.controller';
import { ChannelsService } from './channels.service';
import { InstagramService } from './instagram/instagram.service';
import { InstagramWebhookController } from './instagram/instagram.webhook.controller';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AiModule } from '../ai/ai.module';
import { ConversationsModule } from '../conversations/conversations.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'webhook' }, { name: 'message' }),
    AiModule,
    ConversationsModule,
  ],
  controllers: [ChannelsController, InstagramWebhookController],
  providers: [ChannelsService, InstagramService, PrismaService],
  exports: [InstagramService],
})
export class ChannelsModule {}
