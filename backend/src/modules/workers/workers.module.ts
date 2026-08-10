import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { WebhookProcessor } from './webhook.processor';
import { MessageProcessor } from './message.processor';
import { AiModule } from '../ai/ai.module';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  imports: [
    BullModule.forRoot({ connection: { host: 'localhost', port: 6379 } }),
    BullModule.registerQueue({ name: 'webhook' }, { name: 'message' }),
    AiModule,
  ],
  providers: [WebhookProcessor, MessageProcessor, PrismaService],
})
export class WorkersModule {}
