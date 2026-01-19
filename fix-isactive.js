// Script to fix isActive field for all users
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixIsActive() {
    try {
        // Update all users where isActive is null/undefined to true
        const result = await prisma.user.updateMany({
            where: {
                isActive: null
            },
            data: {
                isActive: true
            }
        });

        console.log(`✅ Updated ${result.count} users with isActive = true`);

        // Verify the fix
        const usersWithUndefined = await prisma.user.count({
            where: {
                isActive: null
            }
        });

        console.log(`Remaining users with NULL isActive: ${usersWithUndefined}`);

    } catch (error) {
        console.error('Error fixing isActive:', error);
    } finally {
        await prisma.$disconnect();
    }
}

fixIsActive();
