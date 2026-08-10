import 'reflect-metadata';
import { PrismaClient } from '@prisma/client';
import { KnowledgeService } from './src/modules/ai/knowledge.service';

const prisma = new PrismaClient();

/**
 * Backfill gold data : indexe les conversations déjà résolues (SOLD/CLOSED)
 * dans la base de connaissances comme Q&R (metadata type: 'conversation').
 *
 * Usage : npx ts-node seed-gold-data.ts
 */
async function seed() {
  console.log('🌱 Backfill gold data (conversations résolues)...');

  const knowledge = new KnowledgeService(prisma as any);
  await knowledge.backfillResolvedConversations();

  console.log('🎉 Backfill terminé !');
}

seed()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
