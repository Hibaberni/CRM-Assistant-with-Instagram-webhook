import { Module } from '@nestjs/common';
import { AgentController } from './agent.controller';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  controllers: [AgentController],
  providers: [PrismaService],
})
export class AgentModule {}
