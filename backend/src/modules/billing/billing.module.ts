import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { StripeService } from './stripe.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  controllers: [BillingController],
  providers: [BillingService, StripeService, PrismaService],
  exports: [BillingService],
})
export class BillingModule {}
