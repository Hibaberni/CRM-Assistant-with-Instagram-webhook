import { Module, forwardRef } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { ConversationsGateway } from './conversations.gateway';
import { AiModule } from '../ai/ai.module';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  imports: [forwardRef(() => AiModule)],
  controllers: [ConversationsController],
  providers: [ConversationsService, ConversationsGateway, PrismaService],
  exports: [ConversationsGateway, ConversationsService],
})
export class ConversationsModule {}
