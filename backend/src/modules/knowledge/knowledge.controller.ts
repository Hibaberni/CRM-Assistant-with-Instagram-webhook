import { Controller, Get, Post, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { KnowledgeService } from '../ai/knowledge.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@ApiTags('Knowledge')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('knowledge')
export class KnowledgeController {
  constructor(private knowledge: KnowledgeService, private prisma: PrismaService) {}

  @Get('documents')
  async findAll(@Query('orgId') orgId?: string) {
    return this.knowledge.findAll(orgId);
  }

  @Post('documents')
  async create(@Body() body: { title: string; content: string; category?: string; organizationId: string }) {
    await this.knowledge.addDocument(body.organizationId, body.title, body.content, body.category);
    return { success: true };
  }

  @Delete('documents/:id')
  async delete(@Param('id') id: string) {
    await this.prisma.document.delete({ where: { id } });
    return { success: true };
  }
}
