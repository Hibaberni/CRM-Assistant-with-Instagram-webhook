import { Controller, Get, Post, Patch, Param, Query, Body, UseGuards, Req, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ConversationsService } from './conversations.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@ApiTags('Conversations')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('conversations')
export class ConversationsController {
  constructor(private conv: ConversationsService, private prisma: PrismaService) {}

  @Get()
  async findAll(@Req() req: any, @Query('orgId') orgId?: string) {
    const user = req.user;
    const where: any = {};

    // 'all' ou absent = pas de filtre d'org (le rôle décide ensuite)
    if (orgId === 'all') orgId = '';

    if (user.role === 'CLIENT') {
      // Les SEULES orgs du client : celles liées à lui + son org auto-créée
      const myOrgs = await this.prisma.organization.findMany({
        where: { OR: [{ clientId: user.id }, { id: user.organizationId }] },
        select: { id: true },
      });
      const myOrgIds = myOrgs.map(o => o.id);

      if (orgId) {
        // Il demande UN projet précis → vérifier qu'il lui appartient
        if (!myOrgIds.includes(orgId)) throw new UnauthorizedException('Accès refusé');
        where.organizationId = orgId;
      } else {
        // Sinon → TOUTES ses orgs seulement (jamais tout le monde)
        where.organizationId = { in: myOrgIds };
      }
    } else if (user.role === 'MANAGER') {
      const myOrgs = await this.prisma.organization.findMany({
        where: { settings: { path: ['assignedManagerId'], equals: user.id } },
        select: { id: true },
      });
      const myOrgIds = myOrgs.map(o => o.id);

      if (orgId) {
        if (!myOrgIds.includes(orgId)) throw new UnauthorizedException('Accès refusé');
        where.organizationId = orgId;
      } else {
        where.organizationId = { in: myOrgIds };
      }
    } else if (user.role === 'AGENT') {
      // AGENT : uniquement son organisation
      const myOrgIds = [user.organizationId].filter(Boolean);
      if (orgId) {
        if (!myOrgIds.includes(orgId)) throw new UnauthorizedException('Accès refusé');
        where.organizationId = orgId;
      } else {
        where.organizationId = { in: myOrgIds };
      }
    } else {
      // ADMIN : voit tout (ou le projet demandé)
      if (orgId) where.organizationId = orgId;
    }

    return this.conv.findAll(where);
  }

  @Get('admin/all')
  async getAllConversationsAdmin(@Req() req: any) {
    if (req.user?.role !== 'ADMIN') throw new UnauthorizedException('Accès réservé aux administrateurs');
    return this.conv.getAllConversationsAdmin();
  }

  @Post() create(@Body() body: { organizationId: string; customerName?: string; customerId?: string; platform?: string }) {
    return this.conv.create(body);
  }
  @Get(':id') findById(@Param('id') id: string) { return this.conv.findById(id); }
  @Patch(':id/status') updateStatus(@Param('id') id: string, @Body('status') status: string) { return this.conv.updateStatus(id, status); }
  @Patch(':id/assign') assign(@Param('id') id: string, @Body('userId') userId: string) { return this.conv.assign(id, userId); }
}
