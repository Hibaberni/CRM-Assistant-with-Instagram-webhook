import { Module, forwardRef } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { IntentsService } from './intents.service';
import { KnowledgeService } from './knowledge.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ConversationsModule } from '../conversations/conversations.module';

@Module({
  imports: [forwardRef(() => ConversationsModule)],
  controllers: [AiController],
  providers: [AiService, IntentsService, KnowledgeService, PrismaService],
  exports: [AiService, KnowledgeService],
})
export class AiModule {}
