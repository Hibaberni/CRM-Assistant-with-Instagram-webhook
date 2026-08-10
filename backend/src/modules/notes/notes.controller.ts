import { Controller, Get, Post, Body, Query, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AiService } from '../ai/ai.service';

@UseGuards(AuthGuard('jwt'))
@Controller('notes')
export class NotesController {
  constructor(private prisma: PrismaService, private ai: AiService) {}

  @Get()
  async getNotes(@Query('conversationId') conversationId: string) {
    return this.prisma.note.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  async createNote(@Body() data: { conversationId: string; content: string }, @Req() req: any) {
    return this.prisma.note.create({
      data: { ...data, authorId: req.user.userId },
    });
  }

  @Post('generate-transfer')
  async generateTransferNote(@Body('conversationId') conversationId: string) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    const history = messages.map(m => `${m.role}: ${m.content}`).join('\n');
    const summary = await this.ai.model.invoke([
      {
        role: 'system',
        content:
          'Génère une note de transfert professionnelle en français, résumant la conversation, le problème du client, et ce qui a été fait. Max 5 phrases.',
      },
      { role: 'user', content: history },
    ]);
    return { note: summary.content.toString() };
  }
}
