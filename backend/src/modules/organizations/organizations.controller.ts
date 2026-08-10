import { Controller, Post, Get, Patch, Delete, Param, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { OrganizationsService } from './organizations.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@ApiTags('Organizations')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('organizations')
export class OrganizationsController {
  constructor(private orgs: OrganizationsService, private prisma: PrismaService) {}

  @Post() create(@Body() body: { name: string; slug: string }) { return this.orgs.create(body); }
  @Get() findAll() { return this.orgs.findAll(); }

  @Get('my-orgs')
  @UseGuards(AuthGuard('jwt'))
  async getMyOrgs(@Req() req: any) {
    const user = req.user;
    const allOrgs = await this.prisma.organization.findMany({ orderBy: { createdAt: 'desc' } });

    if (user.role === 'ADMIN') {
      // ADMIN voit tout
      return { orgs: allOrgs, canFilter: true };
    }

    if (user.role === 'MANAGER') {
      // MANAGER voit seulement ses organisations assignées
      const myOrgs = allOrgs.filter((o: any) => (o.settings as any)?.assignedManagerId === user.userId);
      return { orgs: myOrgs, canFilter: false };
    }

    if (user.role === 'CLIENT') {
      const myOrgs = allOrgs.filter((o: any) => o.clientId === user.userId || o.id === user.organizationId);
      let managerData: { id: string; name: string; email: string } | null = null;
      for (const org of myOrgs) {
        const s = org.settings as any;
        if (s?.assignedManagerId) {
          const manager = await this.prisma.user.findUnique({
            where: { id: s.assignedManagerId },
            select: { id: true, name: true, email: true },
          });
          if (manager) { managerData = manager; break; }
        }
      }
      return { orgs: myOrgs, canFilter: false, myManager: managerData };
    }

    // AGENT : voit son organisation
    const myOrg = allOrgs.find(o => o.id === user.organizationId);
    return { orgs: myOrg ? [myOrg] : [], canFilter: false };
  }

  @Get(':id') findById(@Param('id') id: string) { return this.orgs.findById(id); }
  @Patch(':id') update(@Param('id') id: string, @Body() body: { name?: string }) { return this.orgs.update(id, body); }

  @Patch(':id/settings')
  async updateSettings(@Param('id') id: string, @Body() body: { settings: any }) {
    return this.orgs.update(id, { settings: body.settings });
  }

  @Patch(':id/assign-manager')
  async assignManager(@Param('id') id: string, @Body('managerId') managerId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    const settings = org?.settings ? (org.settings as any) : {};
    settings.assignedManagerId = managerId || null;
    return this.prisma.organization.update({ where: { id }, data: { settings } });
  }

  @Patch(':id/set-client')
  async setClient(@Param('id') id: string, @Body('clientId') clientId: string | null) {
    return this.prisma.organization.update({
      where: { id },
      data: { clientId: clientId || null },
    });
  }

  @Get('by-client')
  async getOrgsByClient() {
    const clients = await this.prisma.user.findMany({
      where: { role: 'CLIENT' },
      select: {
        id: true,
        name: true,
        email: true,
        clientOrgs: {
          select: { id: true, name: true, slug: true, settings: true },
        },
      },
    });
    return clients;
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.orgs.delete(id);
  }
}
