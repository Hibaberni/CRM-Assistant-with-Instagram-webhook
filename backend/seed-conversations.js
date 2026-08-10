"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
const ORG_ID = process.argv[2] || process.env.DEFAULT_ORG_ID;
async function seedConvs() {
    if (!ORG_ID) {
        console.log('❌ Donne un ID d\'organisation');
        return;
    }
    const org = await prisma.organization.findUnique({ where: { id: ORG_ID } });
    if (!org) {
        console.log('❌ Organisation introuvable');
        return;
    }
    let channel = await prisma.channel.findFirst({ where: { organizationId: ORG_ID } });
    if (!channel) {
        channel = await prisma.channel.create({
            data: { platform: 'INSTAGRAM', accountId: 'auto-' + ORG_ID.substring(0, 6), organizationId: ORG_ID },
        });
    }
    const clients = [
        { name: 'Sophie Martin', msg: 'Bonjour, combien coûte le produit premium ?' },
        { name: 'Lucas Bernard', msg: 'Quels sont vos horaires d\'ouverture ?' },
        { name: 'Emma Petit', msg: 'Je souhaite retourner un article' },
        { name: 'Thomas Dubois', msg: 'Est-ce que vous livrez en France ?' },
        { name: 'Marie Leroy', msg: 'J\'ai un problème avec ma commande' },
    ];
    for (const client of clients) {
        const conv = await prisma.conversation.create({
            data: { organizationId: ORG_ID, channelId: channel.id, platform: 'INSTAGRAM', customerName: client.name, status: 'NEW' },
        });
        await prisma.message.create({
            data: { content: client.msg, role: 'USER', type: 'SYSTEM', conversationId: conv.id },
        });
        await prisma.actionLog.create({
            data: { action: 'MESSAGE_RECEIVED', details: { message: client.msg }, conversationId: conv.id, organizationId: ORG_ID },
        });
        console.log(`✅ ${client.name}: ${client.msg}`);
    }
    console.log(`\n🎯 5 conversations ajoutées à ${org.name}`);
}
seedConvs().catch(e => console.error(e)).finally(() => prisma.$disconnect());
//# sourceMappingURL=seed-conversations.js.map