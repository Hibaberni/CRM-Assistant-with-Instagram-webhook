import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { AuthModule } from './modules/auth/auth.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { ChannelsModule } from './modules/channels/channels.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { MessagesModule } from './modules/messages/messages.module';
import { WorkersModule } from './modules/workers/workers.module';
import { AiModule } from './modules/ai/ai.module';
import { KnowledgeModule } from './modules/knowledge/knowledge.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { BillingModule } from './modules/billing/billing.module';
import { NotesModule } from './modules/notes/notes.module';
import { AgentModule } from './modules/agent/agent.module';
import { PrivacyController } from './privacy.controller';
import { WebhookModule } from './modules/webhook/webhook.module';

@Module({
  controllers: [PrivacyController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    OrganizationsModule,
    ChannelsModule,
    ConversationsModule,
    MessagesModule,
    WorkersModule,
    AiModule,
    KnowledgeModule,
    DashboardModule,
    NotificationsModule,
    BillingModule,
    NotesModule,
    AgentModule,
    WebhookModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
