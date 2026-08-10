import { Module } from '@nestjs/common';
import { NotesController } from './notes.controller';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [AiModule],
  controllers: [NotesController],
  providers: [PrismaService],
})
export class NotesModule {}
