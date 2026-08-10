import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { OpenAIEmbeddings } from '@langchain/openai';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

@Injectable()
export class KnowledgeService {
  private embeddings = new OpenAIEmbeddings({
    modelName: process.env.AI_EMBEDDING_MODEL || 'openai/text-embedding-3-small',
    configuration: { baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1' },
  });

  private splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000, // ~1000 caractères par morceau
    chunkOverlap: 200, // 20% de chevauchement pour ne pas couper une phrase
    separators: ['\n\n', '\n', '.', ' ', ''],
  });

  constructor(private prisma: PrismaService) {}

  async findAll(orgId?: string) {
    const docs = orgId
      ? await this.prisma.document.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: 'desc' } })
      : await this.prisma.document.findMany({ orderBy: { createdAt: 'desc' } });
    // Exclure la gold data interne (conversations résolues) de la liste UI
    return docs.filter(d => (d.metadata as any)?.type !== 'conversation');
  }

  /**
   * Retrieval HYBRIDE : vecteur (pgvector) + mots-clés (fulltext français),
   * filtré par organizationId (zéro fuite entre clients).
   */
  async searchRelevantDocs(orgId: string, query: string): Promise<string> {
    try {
      const embedding = await this.embeddings.embedQuery(query);
      const vectorQuery = `[${embedding.join(',')}]`;

      const documents = await this.prisma.$queryRaw<Array<{ content: string; title: string; metadata: any; similarity: number }>>`
        SELECT content, metadata, title,
          1 - (embedding <=> ${vectorQuery}::vector) as similarity
        FROM "Document"
        WHERE "organizationId" = ${orgId}
        AND (
          1 - (embedding <=> ${vectorQuery}::vector) > 0.75
          OR
          to_tsvector('french', content) @@ plainto_tsquery('french', ${query})
        )
        ORDER BY similarity DESC NULLS LAST
        LIMIT 5;
      `;

      if (!documents.length) return '';

      return documents.map(d => {
        const isConv = (d.metadata as any)?.type === 'conversation';
        const header = isConv ? '[Q&R conversation résolue]' : `[${d.title}]`;
        return `${header}\n${d.content}`;
      }).join('\n\n---\n\n');
    } catch (e: any) {
      // Fallback : pgvector/embeddings indisponibles → scoring par mots-clés
      console.error('⚠️ Retrieval hybride échoué, fallback mots-clés:', e.message);
      return this.keywordSearch(orgId, query);
    }
  }

  /** Fallback : recherche par mots-clés (comportement historique) */
  private async keywordSearch(orgId: string, query: string): Promise<string> {
    const docs = await this.prisma.document.findMany({
      where: { organizationId: orgId },
      select: { title: true, content: true, category: true },
    });

    if (!docs.length) return '';

    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const scored = docs.map(doc => {
      const text = `${doc.title} ${doc.content}`.toLowerCase();
      const score = keywords.reduce((sum, kw) => sum + (text.includes(kw) ? 1 : 0), 0);
      return { ...doc, score };
    });

    const best = scored.sort((a, b) => b.score - a.score).slice(0, 3);
    return best.map(d => `[${d.category}] ${d.title}:\n${d.content}`).join('\n\n---\n\n');
  }

  /**
   * Ajout d'un document : chunking optimal + embeddings, un Document par chunk.
   */
  async addDocument(orgId: string, title: string, content: string, category?: string, metadata?: any) {
    const cleanContent = content.replace(/\0/g, '').trim() || '(Contenu vide)';
    try {
      // 1. Chunking optimal
      const chunks = await this.splitter.splitText(cleanContent);
      const texts = chunks.length ? chunks : [cleanContent];

      // 2. Embeddings (best-effort : si l'API échoue, on stocke sans vecteur)
      let embeddings: number[][] = [];
      try {
        embeddings = await this.embeddings.embedDocuments(texts);
      } catch (e: any) {
        console.error('⚠️ Embeddings indisponibles, stockage sans vecteur:', e.message);
      }

      // 3. Un Document par chunk
      for (let i = 0; i < texts.length; i++) {
        const doc = await this.prisma.document.create({
          data: {
            title: texts.length > 1 ? `${title || 'Document'} (partie ${i + 1}/${texts.length})` : title || 'Document',
            content: texts[i],
            category: category || 'FAQ',
            organizationId: orgId,
            metadata: metadata || null,
          },
        });
        if (embeddings[i]) {
          const vec = `[${embeddings[i].join(',')}]`;
          await this.prisma.$executeRaw`UPDATE "Document" SET embedding = ${vec}::vector WHERE id = ${doc.id}`;
        }
      }
      console.log(`✅ Document ajouté (${texts.length} chunk(s)):`, title);
    } catch (e: any) {
      console.error('❌ Erreur ajout document:', e.message);
    }
  }

  /**
   * Multi-sources : indexe une conversation résolue comme gold data (Q&R réelles).
   * Les paires USER → ASSISTANT sont stockées avec metadata { type: 'conversation', conversationId }.
   */
  async indexConversation(conversationId: string) {
    try {
      // Déjà indexée ? On évite les doublons.
      const existing = await this.prisma.document.findFirst({
        where: { metadata: { path: ['conversationId'], equals: conversationId } },
      });
      if (existing) return;

      const conv = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
      if (!conv) return;

      // Construire des paires Q&R (message client → réponse assistant)
      const pairs: string[] = [];
      let pending: string | null = null;
      for (const m of conv.messages) {
        if (m.role === 'USER') {
          pending = m.content;
        } else if (m.role === 'ASSISTANT' && pending) {
          pairs.push(`Q: ${pending}\nR: ${m.content}`);
          pending = null;
        }
      }
      if (!pairs.length) return;

      const content = pairs.join('\n\n');
      const chunks = await this.splitter.splitText(content);
      const texts = chunks.length ? chunks : [content];

      let embeddings: number[][] = [];
      try {
        embeddings = await this.embeddings.embedDocuments(texts);
      } catch (e: any) {
        console.error('⚠️ Embeddings indisponibles pour la conversation:', e.message);
      }

      for (let i = 0; i < texts.length; i++) {
        const doc = await this.prisma.document.create({
          data: {
            title: `Q&R résolue ${conv.id.slice(0, 8)}${texts.length > 1 ? ` (${i + 1}/${texts.length})` : ''}`,
            content: texts[i],
            category: 'CONVERSATION',
            organizationId: conv.organizationId,
            metadata: { type: 'conversation', conversationId: conv.id },
          },
        });
        if (embeddings[i]) {
          const vec = `[${embeddings[i].join(',')}]`;
          await this.prisma.$executeRaw`UPDATE "Document" SET embedding = ${vec}::vector WHERE id = ${doc.id}`;
        }
      }
      console.log(`✅ Conversation résolue indexée (${texts.length} chunk(s)):`, conversationId);
    } catch (e: any) {
      console.error('❌ Erreur indexation conversation:', e.message);
    }
  }

  /**
   * Backfill : indexe toutes les conversations déjà résolues (SOLD/CLOSED)
   * qui n'ont pas encore été transformées en gold data.
   */
  async backfillResolvedConversations() {
    const resolved = await this.prisma.conversation.findMany({
      where: { status: { in: ['SOLD', 'CLOSED'] } },
      select: { id: true },
    });
    console.log(`📚 Backfill gold data : ${resolved.length} conversation(s) résolue(s) trouvée(s)`);
    let indexed = 0;
    for (const conv of resolved) {
      const before = await this.prisma.document.count({
        where: { metadata: { path: ['conversationId'], equals: conv.id } },
      });
      if (before > 0) continue; // déjà indexée
      await this.indexConversation(conv.id);
      indexed++;
    }
    console.log(`✅ Backfill terminé : ${indexed} conversation(s) indexée(s)`);
  }
}
