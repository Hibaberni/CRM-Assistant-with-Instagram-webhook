import { Controller, Get, Patch, Delete, Param, Body, Query, UseGuards, Req, UnauthorizedException, ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PrismaService } from '../../core/prisma/prisma.service';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('users')
export class UsersController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async findAll(@Req() req: any, @Query('organizationId') orgId?: string) {
    const user = req.user;
    const where: any = {};

    // Demande d'une organisation précise (ex: dropdown des agents) → vérifier l'accès
    if (orgId) {
      if (user.role === 'CLIENT') {
        const allowed = await this.prisma.organization.findFirst({
          where: { id: orgId, OR: [{ clientId: user.id }, { id: user.organizationId }] },
          select: { id: true },
        });
        if (!allowed) throw new UnauthorizedException('Accès refusé');
      } else if (user.role === 'MANAGER') {
        const allowed = await this.prisma.organization.findFirst({
          where: { id: orgId, OR: [{ settings: { path: ['assignedManagerId'], equals: user.id } }, { id: user.organizationId }] },
          select: { id: true },
        });
        if (!allowed) throw new UnauthorizedException('Accès refusé');
      } else if (user.role === 'AGENT') {
        // AGENT : uniquement son organisation
        if (orgId !== user.organizationId) throw new UnauthorizedException('Accès refusé');
      }
      where.organizationId = orgId;
    } else if (user.role === 'MANAGER') {
      // 1. Les projets assignés à CE manager
      const assignedOrgs = await this.prisma.organization.findMany({
        where: { settings: { path: ['assignedManagerId'], equals: user.id } },
        select: { clientId: true },
      });
      const clientIds = assignedOrgs.map(o => o.clientId).filter(Boolean);

      // 2. Ne renvoyer que ces clients (+ lui-même pour son profil)
      where.OR = [
        { id: { in: clientIds } },
        { id: user.id },
      ];
    } else if (user.role === 'CLIENT') {
      where.id = user.id; // Le client ne voit que lui-même
    } else if (user.role === 'AGENT') {
      where.organizationId = user.organizationId; // AGENT : uniquement son organisation
    }
    // ADMIN : where reste vide → voit tout

    // Masquer les comptes désactivés (suppression souple)
    where.isActive = true;

    return this.prisma.user.findMany({
      where,
      select: { id: true, email: true, name: true, role: true, createdAt: true, organizationId: true, organization: { select: { name: true } } },
    });
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() data: { name?: string; email?: string }) {
    return this.prisma.user.update({ where: { id }, data });
  }

  @Patch(':id/role')
  async updateRole(@Param('id') id: string, @Body('role') role: string) {
    return this.prisma.user.update({ where: { id }, data: { role } });
  }

  /**
   * Vérifie qu'un acteur peut supprimer/désactiver un utilisateur cible.
   * - Personne ne peut agir sur son propre compte
   * - ADMIN : tout le monde
   * - MANAGER : uniquement ses clients assignés
   * - CLIENT : uniquement les utilisateurs de SON organisation (sous-clients)
   * - AGENT : interdit
   */
  private async assertCanModifyTarget(actor: any, targetId: string) {
    // Empêcher d'agir sur son propre compte
    if (actor.id === targetId) {
      throw new BadRequestException('Vous ne pouvez pas supprimer votre propre compte');
    }
    if (actor.role === 'AGENT') throw new ForbiddenException('Accès refusé');

    if (actor.role === 'CLIENT') {
      const target = await this.prisma.user.findUnique({
        where: { id: targetId },
        select: { organizationId: true },
      });
      if (!target || target.organizationId !== actor.organizationId) {
        throw new ForbiddenException('Accès refusé');
      }
      return;
    }

    if (actor.role === 'MANAGER') {
      const assignedOrgs = await this.prisma.organization.findMany({
        where: { settings: { path: ['assignedManagerId'], equals: actor.id } },
        select: { clientId: true },
      });
      const clientIds = assignedOrgs.map(o => o.clientId).filter(Boolean);
      if (!clientIds.includes(targetId)) throw new ForbiddenException('Accès refusé');
    }
    // ADMIN : tout est autorisé
  }

  @Patch(':id/deactivate')
  async deactivate(@Param('id') id: string, @Req() req: any) {
    await this.assertCanModifyTarget(req.user, id);
    // Suppression souple (désactivation) : garde l'historique des conversations
    return this.prisma.user.update({ where: { id }, data: { isActive: false } });
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    await this.assertCanModifyTarget(req.user, id);
    const existing = await this.prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Utilisateur introuvable');
    // Suppression SOUPLE (désactivation) : évite les erreurs de clés étrangères
    // et garde l'historique des conversations
    return this.prisma.user.update({
      where: { id },
      data: { isActive: false },
    });
  }

  @Patch(':id/password')
  async updatePassword(@Param('id') id: string, @Body() body: { oldPassword: string; newPassword: string }) {
    const bcrypt = require('bcryptjs');
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new Error('Utilisateur introuvable');
    const valid = await bcrypt.compare(body.oldPassword, user.password);
    if (!valid) throw new Error('Ancien mot de passe incorrect');
    const hash = await bcrypt.hash(body.newPassword, 10);
    return this.prisma.user.update({ where: { id }, data: { password: hash } });
  }
}
