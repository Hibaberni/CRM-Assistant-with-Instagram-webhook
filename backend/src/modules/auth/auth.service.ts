import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../core/prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) throw new ConflictException('Email already exists');

    // Créer une organisation par défaut si non fournie
    let orgId = dto.organizationId;
    if (!orgId) {
      const org = await this.prisma.organization.create({
        data: { name: `${dto.name}'s Organization`, slug: dto.email.split('@')[0] + '-org' },
      });
      orgId = org.id;
    }

    const hash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { 
        email: dto.email, 
        password: hash, 
        name: dto.name, 
        role: dto.role || 'AGENT', 
        organizationId: orgId,
        metadata: dto.parentClientId ? { parentClientId: dto.parentClientId } : undefined,
      },
    });
    return this.generateToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.isActive || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.generateToken(user);
  }

  private generateToken(user: any) {
    const payload = { sub: user.id, email: user.email, role: user.role, organizationId: user.organizationId };
    return {
      access_token: this.jwt.sign(payload),
      user: { id: user.id, email: user.email, name: user.name, role: user.role, organizationId: user.organizationId },
    };
  }
}
