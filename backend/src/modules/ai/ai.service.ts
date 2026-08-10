import { Injectable, Logger } from '@nestjs/common';
import { ChatOpenAI } from '@langchain/openai';
import { ChatPromptTemplate, MessagesPlaceholder } from '@langchain/core/prompts';
import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { PrismaService } from '../../core/prisma/prisma.service';
import { IntentsService } from './intents.service';
import { ConversationsGateway } from '../conversations/conversations.gateway';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  model = new ChatOpenAI({
    modelName: process.env.AI_MODEL || 'openai/gpt-4o-mini',
    temperature: 0.2,
    maxTokens: 500,
    configuration: { baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1' },
  });

  private confidenceModel = new ChatOpenAI({
    modelName: process.env.AI_MODEL || 'openai/gpt-4o-mini',
    temperature: 0.0,
    maxTokens: 10,
    configuration: { baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1' },
  });

  constructor(
    private prisma: PrismaService,
    private intents: IntentsService,
    private gateway: ConversationsGateway,
  ) {}

  // ===== 1) RÉCUPÉRATION : les documents importés =====
  private async getKnowledgeContext(organizationId: string, query: string, role: string = 'CLIENT'): Promise<string> {
    console.log('🔍 Knowledge org:', organizationId, '| question:', query);

    let docs: any[];

    if (role === 'ADMIN') {
      // Admin : tous les documents importés (toutes les orgs)
      docs = await this.prisma.document.findMany({
        select: { title: true, category: true, content: true, metadata: true },
      });
    } else {
      // Manager/Client : uniquement les documents de SON organisation
      docs = await this.prisma.document.findMany({
        where: { organizationId },
        select: { title: true, category: true, content: true, metadata: true },
      });

      // ✅ FALLBACK : si aucun doc pour cette org, chercher partout
      // (règle le décalage d'org quand les docs ont été importés dans une autre org)
      if (docs.length === 0) {
        console.log('⚠️ Aucun doc pour org', organizationId, '→ recherche globale');
        docs = await this.prisma.document.findMany({
          select: { title: true, category: true, content: true, metadata: true },
        });
      }
    }

    // Exclure la gold data interne (conversations résolues) : uniquement les documents importés
    docs = docs.filter(d => (d.metadata as any)?.type !== 'conversation');

    if (!docs || docs.length === 0) return '';

    // Score par mots-clés (avec pluriel)
    const keywords = (query || '').toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const scored = docs.map(d => {
      const text = `${d.title} ${d.category || ''} ${d.content || ''}`.toLowerCase();
      const score = keywords.reduce((acc, k) => {
        const root = k.endsWith('s') ? k.slice(0, -1) : k;
        return acc + (text.includes(k) || text.includes(root) ? 1 : 0);
      }, 0);
      return { ...d, score };
    }).sort((a, b) => b.score - a.score);

    const relevant = scored.filter(d => d.score > 0);
    const top = (relevant.length > 0 ? relevant : scored).slice(0, 5);

    return top.map(d => `### [${d.category || 'Document'}] ${d.title}\n${d.content}`).join('\n\n---\n\n');
  }

  // ===== 2) PROMPT : répondre depuis les documents + connaissances générales =====
  private getSystemPrompt(context: string): string {
    return `Tu es un assistant client pour cette organisation.

DOCUMENTS DE L'ENTREPRISE:
${context || '(aucun document importé)'}

RÈGLES:
1. Si la réponse se trouve dans les documents → réponds avec CES informations (sois précis).
2. Si la réponse ne se trouve PAS dans les documents → réponds quand même avec tes connaissances générales, de façon utile et naturelle.
3. Exception : si on te demande un PRIX, un DÉLAI ou une info spécifique de l'entreprise qui n'est pas dans les documents → réponds honnêtement :
   "Je n'ai pas cette information précise, mais je peux vous aider sur nos produits, la livraison ou autre chose. 😊"
4. Si le client te salue (bonjour, merci, ok...) → réponds chaleureusement, sans chercher dans les documents.
5. Sois concis, chaleureux et professionnel.`;
  }

  // ===== 3) SALUTATIONS : réponse sans chercher dans les docs =====
  private readonly SOCIAL = ['bonjour','salut','bonsoir','hello','hi','coucou','hey','merci','ok',"d'accord",'oui','non','super','parfait','👍','😊','au revoir','bonne journée','bye'];

  private isSocialMessage(text: string): boolean {
    const t = (text || '').toLowerCase().trim();
    if (!t) return true;
    if (this.SOCIAL.includes(t)) return true;
    return /^[!?.,\s]*$/.test(t);
  }

  async handleIncomingMessage(conversationId: string, messageContent: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { organization: true },
    });
    if (!conv) return;

    // Vérifier si l'IA est activée pour cette organisation (4 = désactivé)
    const orgSettings = conv.organization.settings as any;
    const aiEnabled = orgSettings?.aiLevel !== 4;

    // Sauvegarder le message client
    await this.prisma.message.create({
      data: { content: messageContent, role: 'USER', type: 'SYSTEM', conversationId },
    });

    // ===== SALUTATIONS : réponse directe sans chercher dans les documents =====
    const trimmed = (messageContent || '').trim();
    if (aiEnabled && this.isSocialMessage(trimmed)) {
      const reply = "Bonjour ! 😊 Je suis là pour vous aider. Vous pouvez me demander nos prix, nos produits, la livraison...";
      const saved = await this.prisma.message.create({
        data: { content: reply, role: 'ASSISTANT', type: 'AI', conversationId },
      });
      this.gateway.emitNewMessage(conv.organizationId, saved);
      await this.prisma.actionLog.create({
        data: {
          action: 'AI_RESPONSE',
          details: { message: trimmed, reply, intent: 'GREETING' },
          conversationId,
          organizationId: conv.organizationId,
        },
      });
      return;
    }

    // Détecter l'intention
    const intent = await this.intents.detectIntent(messageContent);
    this.logger.log(`Intention détectée: ${intent}`);

    // Réponses basées sur les documents importés (avec fallback global)
    const context = await this.getKnowledgeContext(conv.organizationId, trimmed);
    console.log('📦 CONTEXTE RETROUVÉ (longueur):', context.length);
    const systemPrompt = this.getSystemPrompt(context);

    // ========== DÉTECTION DE MÉCONTENTEMENT ==========
    let isNegative = false;
    try {
      const sentimentPrompt = `Analyse le sentiment du message suivant. 
Réponds UNIQUEMENT par un seul mot: POSITIVE, NEGATIVE, ou NEUTRAL.

Message: "${messageContent}"`;

      const sentiment = await this.confidenceModel.invoke([
        { role: 'system', content: 'Tu analyses le sentiment des messages clients.' },
        { role: 'user', content: sentimentPrompt },
      ]);

      const sentimentResult = sentiment.content.toString().trim();
      isNegative = sentimentResult === 'NEGATIVE';

      if (sentimentResult === 'POSITIVE') {
        const currentMetadata = (conv.metadata as any) || {};
        await this.prisma.conversation.update({
          where: { id: conversationId },
          data: { metadata: { ...currentMetadata, sentiment: 'POSITIVE' } },
        });
      }

      if (isNegative) {
        this.logger.warn(`⚠️ Sentiment négatif détecté conversation ${conversationId}`);

        // Log d'alerte
        await this.prisma.actionLog.create({
          data: {
            action: 'AI_NEGATIVE_SENTIMENT',
            details: { message: messageContent, sentiment: 'NEGATIVE' },
            conversationId,
            organizationId: conv.organizationId,
          },
        });

        // Marquer comme urgent + transférer à un humain
        const currentMetadata = (conv.metadata as any) || {};
        await this.prisma.conversation.update({
          where: { id: conversationId },
          data: {
            status: 'WAITING_AGENT',
            metadata: { ...currentMetadata, urgent: true, urgentReason: 'Client mécontent' },
          },
        });

        // Notifier les agents
        this.gateway.emitAiNeedsHuman(conv.organizationId, {
          conversationId,
          message: '🚨 Client mécontent - intervention urgente',
          intent,
          confidence: 0,
        });

        // Message de réponse automatique avant transfert
        await this.prisma.message.create({
          data: {
            content: "Je comprends votre mécontentement. Un conseiller va vous répondre immédiatement.",
            role: 'ASSISTANT',
            type: 'AI',
            conversationId,
          },
        });
      }
    } catch (e) {
      this.logger.warn('Erreur analyse sentiment:', e?.message);
    }
    // ==================================================

    // Log si RAG vide
    if (!context || context.trim() === '') {
      await this.prisma.actionLog.create({
        data: {
          action: 'AI_NO_CONTEXT',
          details: { message: messageContent, intent, warning: 'Aucun document pertinent trouvé dans la base de connaissances' },
          conversationId,
          organizationId: conv.organizationId,
        },
      });
    }

    // Si le client est mécontent, ne pas répondre automatiquement
    if (isNegative) return;

    if (!aiEnabled) return;

    // Toujours répondre automatiquement (plus de niveaux)
    await this.generateAndSendResponse(conv, messageContent, systemPrompt, conversationId);

    // Extraire les infos du message client
    const extractionPrompt = `Extrais les informations suivantes du message si présentes : 
- nom (name)
- email
- téléphone (phone)
- produit intéressé (product)

Réponds UNIQUEMENT en JSON, sans texte supplémentaire. 
Si une info n'est pas présente, mets null.

Message: "${messageContent}"

Format: {"name": null, "email": null, "phone": null, "product": null}`;

    try {
      const extraction = await this.model.invoke([
        { role: 'system', content: 'Tu es un extracteur de données. Réponds uniquement en JSON valide.' },
        { role: 'user', content: extractionPrompt },
      ]);
      const extracted = JSON.parse(extraction.content.toString());

      // Sauvegarder si on a trouvé quelque chose
      if (extracted.name || extracted.email || extracted.phone || extracted.product) {
        await this.prisma.conversation.update({
          where: { id: conversationId },
          data: {
            metadata: {
              ...(conv.metadata as any || {}),
              lead: extracted,
              leadCapturedAt: new Date().toISOString(),
            },
          },
        });
        this.logger.log(`📋 Lead capturé: ${JSON.stringify(extracted)}`);
      }
    } catch (e) {
      // Si le parsing JSON échoue, on ignore
    }
  }

  private async generateAndSendResponse(conv: any, message: string, systemPrompt: string, conversationId: string) {
    // 1. Historique récent de la conversation (5 derniers messages)
    const history = await this.getConversationHistory(conversationId);

    // 2. Prompt engineering
    const prompt = ChatPromptTemplate.fromMessages([
      ['system', systemPrompt],
      new MessagesPlaceholder('history'), // historique de LA conversation en cours
      ['human', '{question}'],
    ]);

    // 3. Modèle RAPIDE : gpt-4o-mini direct, pas de fallback qui attend
    const model = new ChatOpenAI({
      modelName: process.env.AI_MODEL || 'openai/gpt-4o-mini',
      temperature: 0.1,
      maxTokens: 500,
      configuration: { baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1' },
    });

    let response;
    try {
      const chain = prompt.pipe(model);
      response = await chain.invoke({
        history,
        question: message,
      });
    } catch (e: any) {
      console.log('⚠️ Erreur génération IA:', e.message);
      await this.prisma.actionLog.create({
        data: {
          action: 'AI_ERROR',
          details: { error: e.message, message, fallback: true },
          conversationId,
          organizationId: conv.organizationId,
        },
      });
      return;
    }
    const reply = response.content.toString();

    // Sauvegarder et notifier
    const saved = await this.prisma.message.create({
      data: { content: reply, role: 'ASSISTANT', type: 'AI', conversationId },
    });
    console.log('🤖 Réponse IA:', reply.substring(0, 80));
    this.gateway.emitNewMessage(conv.organizationId, saved);

    await this.prisma.actionLog.create({
      data: { action: 'AI_RESPONSE', details: { message, reply }, conversationId, organizationId: conv.organizationId },
    });
  }

  /** Historique récent de la conversation (5 derniers messages) sous forme de messages LangChain */
  private async getConversationHistory(conversationId: string) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    return messages.reverse().map(m =>
      m.role === 'USER' ? new HumanMessage(m.content) : new AIMessage(m.content)
    );
  }
}