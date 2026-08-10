"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function diagnostic() {
    console.log('\n🔍 DIAGNOSTIC DU PROJET\n');
    console.log('📦 BASE DE DONNÉES');
    const orgs = await prisma.organization.findMany();
    console.log(`   Organisations: ${orgs.length}`);
    for (const o of orgs) {
        const convs = await prisma.conversation.count({ where: { organizationId: o.id } });
        console.log(`   - ${o.name} (${o.id.substring(0, 8)}...): ${convs} conversations`);
    }
    console.log('\n🔌 ENDPOINTS API');
    const endpoints = [
        ['GET', '/api/organizations'],
        ['POST', '/api/auth/login', { email: 'admin@test.com', password: '123456' }],
    ];
    for (const [method, url, body] of endpoints) {
        try {
            const res = await fetch('http://localhost:3000' + url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: body ? JSON.stringify(body) : undefined,
            });
            console.log(`   ${method} ${url}: ${res.status}`);
        }
        catch (e) {
            console.log(`   ❌ ${method} ${url}: BACKEND INDISPONIBLE`);
        }
    }
    console.log('\n📋 MODÈLES');
    const models = ['Organization', 'User', 'Channel', 'Conversation', 'Message', 'Document', 'ActionLog'];
    for (const model of models) {
        try {
            const count = await prisma[model.toLowerCase()].count();
            console.log(`   ✅ ${model}: ${count} enregistrements`);
        }
        catch (e) {
            console.log(`   ❌ ${model}: ERREUR`);
        }
    }
    console.log('\n✅ DIAGNOSTIC TERMINÉ\n');
}
diagnostic().finally(() => prisma.$disconnect());
//# sourceMappingURL=diagnostic.js.map