const prisma = require('./src/config/prisma');

async function debugDeep() {
    console.log('--- Deep Debug Active Users ---');
    const now = new Date();
    const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);

    console.log(`Server Time (Now): ${now.toISOString()}`);
    console.log(`Threshold (5 mins ago): ${fiveMinutesAgo.toISOString()}`);

    try {
        const allUsers = await prisma.user.findMany({
            select: { id: true, email: true, lastLogin: true }
        });

        console.log(`\nTotal Users in DB: ${allUsers.length}`);
        allUsers.forEach(u => {
            console.log(`- User: ${u.email}, LastLogin: ${u.lastLogin ? u.lastLogin.toISOString() : 'NULL'}`);
            if (u.lastLogin) {
                const isActive = u.lastLogin >= fiveMinutesAgo;
                console.log(`  -> Is Active? ${isActive} (Diff: ${(u.lastLogin - now) / 1000}s from now)`);
            }
        });

        const activeQuery = await prisma.user.count({
            where: {
                lastLogin: {
                    gte: fiveMinutesAgo
                }
            }
        });

        console.log(`\nPrisma Query Count (>= ${fiveMinutesAgo.toISOString()}): ${activeQuery}`);

    } catch (error) {
        console.error('Debug Error:', error);
    }
}

debugDeep();
