import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';

@Injectable()
export class OrganizationsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.organization.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async create(data: { name: string; slug: string }) {
    return this.prisma.organization.create({ data });
  }

  async findById(id: string) {
    const org = await this.prisma.organization.findUnique({ where: { id }, include: { users: true, channels: true } });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

async update(id: string, data: { name?: string; slug?: string; settings?: any }) {
  // Vérifier que le slug n'est pas déjà pris par UNE AUTRE organisation
  if (data.slug !== undefined && data.slug?.trim()) {
    const existing = await this.prisma.organization.findFirst({
      where: { slug: data.slug, id: { not: id } }
    });
    if (existing) {
      throw new Error('Ce slug est déjà utilisé par une autre organisation');
    }
  } else if (data.slug !== undefined) {
    delete data.slug; // slug vide → on l'enlève
  }
  return this.prisma.organization.update({ where: { id }, data });
}


  async delete(id: string) {
    // Supprimer d'abord les relations
    await this.prisma.message.deleteMany({ where: { conversation: { organizationId: id } } });
    await this.prisma.conversation.deleteMany({ where: { organizationId: id } });
    await this.prisma.document.deleteMany({ where: { organizationId: id } });
    await this.prisma.channel.deleteMany({ where: { organizationId: id } });
    await this.prisma.actionLog.deleteMany({ where: { organizationId: id } });
    await this.prisma.user.deleteMany({ where: { organizationId: id } });
    // Puis supprimer l'organisation
    return this.prisma.organization.delete({ where: { id } });
  }
}
