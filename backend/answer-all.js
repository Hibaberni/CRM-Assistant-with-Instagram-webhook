"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function answerAll() {
    const orgId = process.env.DEFAULT_ORG_ID || '77f93a51-9f5a-48eb-ae0b-b20505dededd';
    const convs = await prisma.conversation.findMany({
        where: { organizationId: orgId, status: 'NEW' },
        include: { messages: { take: 1, orderBy: { createdAt: 'asc' } } },
    });
    console.log(`📬 ${convs.length} conversations en attente\n`);
    for (const conv of convs) {
        const lastMsg = conv.messages[0]?.content || '(aucun message)';
        console.log(`➡️ ${conv.customerName}: "${lastMsg.substring(0, 50)}"`);
        try {
            const res = await fetch('http://localhost:3000/api/ai/process', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ conversationId: conv.id, message: lastMsg }),
            });
            const data = await res.json();
            console.log(`   ✅ Réponse IA générée`);
        }
        catch (e) {
            console.log(`   ❌ Erreur: ${e.message}`);
        }
    }
    console.log(`\n✅ Terminé !`);
}
answerAll().finally(() => prisma.$disconnect());
//# sourceMappingURL=answer-all.js.map