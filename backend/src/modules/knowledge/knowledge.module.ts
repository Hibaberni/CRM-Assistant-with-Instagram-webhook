import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { KnowledgeController } from './knowledge.controller';
import { DocumentUploadController } from './document-upload.controller';
import { AiModule } from '../ai/ai.module';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  imports: [
    AiModule,
    MulterModule.register({ storage: memoryStorage() }),
  ],
  controllers: [KnowledgeController, DocumentUploadController],
  providers: [PrismaService],
})
export class KnowledgeModule {}
