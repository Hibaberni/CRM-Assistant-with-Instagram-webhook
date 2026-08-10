"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function seed() {
    console.log('🌱 Seed en cours...');
    const org = await prisma.organization.create({
        data: { name: 'Ma Boutique Test', slug: 'ma-boutique-test' },
    });
    console.log(`✅ Organisation créée: ${org.id}`);
    const docs = [
        { title: 'Prix des produits', content: "Nos produits coûtent 25€ pour le modèle standard et 45€ pour le modèle premium. Livraison offerte dès 50€ d'achat." },
        { title: "Horaires d'ouverture", content: 'Ouvert du lundi au vendredi de 9h00 à 18h00. Le samedi de 10h00 à 16h00. Fermé le dimanche et les jours fériés.' },
        { title: 'Politique de retour', content: "Retour accepté sous 30 jours après réception. Remboursement sous 14 jours ouvrés. Produit doit être dans son emballage d'origine." },
        { title: 'Livraison', content: "Livraison standard sous 3-5 jours ouvrés (5€). Livraison express sous 24h (12€). Gratuite dès 50€ d'achat." },
        { title: 'FAQ', content: "Q: Comment suivre ma commande ? R: Un email de suivi vous est envoyé après expédition. Q: Acceptez-vous les paiements en plusieurs fois ? R: Oui, via PayPal et Klarna." },
    ];
    for (const doc of docs) {
        await prisma.document.create({
            data: { ...doc, organizationId: org.id },
        });
    }
    console.log(`✅ ${docs.length} documents ajoutés`);
    const channel = await prisma.channel.create({
        data: { platform: 'INSTAGRAM', accountId: 'test-instagram-1', organizationId: org.id },
    });
    console.log(`✅ Canal Instagram créé: ${channel.id}`);
    const clients = [
        { name: 'Sophie Martin', externalId: 'ig-sophie', msg: 'Bonjour, combien coûte votre produit premium ?' },
        { name: 'Lucas Bernard', externalId: 'ig-lucas', msg: "Quels sont vos horaires d'ouverture le samedi ?" },
        { name: 'Emma Petit', externalId: 'ig-emma', msg: 'Je voudrais retourner un article, comment faire ?' },
    ];
    for (const client of clients) {
        const conv = await prisma.conversation.create({
            data: {
                organizationId: org.id,
                channelId: channel.id,
                platform: 'INSTAGRAM',
                externalId: client.externalId,
                customerName: client.name,
                status: 'NEW',
            },
        });
        await prisma.message.create({
            data: { content: client.msg, role: 'USER', type: 'SYSTEM', conversationId: conv.id },
        });
        await prisma.actionLog.create({
            data: { action: 'MESSAGE_RECEIVED', details: { message: client.msg }, conversationId: conv.id, organizationId: org.id },
        });
        console.log(`✅ Conversation créée pour ${client.name}`);
    }
    console.log('\n🎉 Seed terminé !');
    console.log(`📋 ID Organisation: ${org.id}`);
    console.log('🔑 Utilise cet ID dans le frontend pour voir les données.');
}
seed()
    .catch(e => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=seed-test-data.js.map