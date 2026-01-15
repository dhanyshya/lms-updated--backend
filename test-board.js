const prisma = require('./src/config/prisma');

async function testBoardEndpoint() {
    try {
        // First, let's check if we have a user
        console.log('Checking for users...');
        const users = await prisma.user.findMany({
            select: { id: true, email: true, name: true }
        });
        console.log('Users found:', users);

        if (users.length === 0) {
            console.log('❌ No users found! You need to create a user first.');
            return;
        }

        const testUserId = users[0].id;
        console.log(`\nUsing userId: ${testUserId}`);

        // Test creating/updating board selection
        console.log('\nTesting board selection endpoint logic...');
        const profile = await prisma.userAcademicProfile.upsert({
            where: { userId: testUserId },
            update: {
                board: 'CBSE',
                state: null,
                medium: null
            },
            create: {
                userId: testUserId,
                board: 'CBSE',
                state: null,
                medium: null
            }
        });

        console.log('✅ Success! Profile:', profile);

    } catch (error) {
        console.error('❌ Error:', error.message);
        if (error.meta) {
            console.error('Meta:', error.meta);
        }
    } finally {
        await prisma.$disconnect();
    }
}

testBoardEndpoint();
