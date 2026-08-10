import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';

@Injectable()
export class ChannelsService {
  constructor(private prisma: PrismaService) {}

  async findAll(orgId: string) {
    return this.prisma.channel.findMany({ where: { organizationId: orgId } });
  }

  async create(data: { platform: string; accountId: string; token?: string; organizationId: string }) {
    return this.prisma.channel.create({ data });
  }

  async delete(id: string) {
    return this.prisma.channel.delete({ where: { id } });
  }
}
