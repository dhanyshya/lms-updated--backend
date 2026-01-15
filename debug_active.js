const prisma = require('./src/config/prisma');

async function debugActiveUsers() {
    console.log('--- Debugging Active User Count ---');
    try {
        // 1. Get current count
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
        console.log('Checking users active since:', fiveMinutesAgo.toISOString());

        const activeUsersBefore = await prisma.user.findMany({
            where: { lastLogin: { gte: fiveMinutesAgo } }
        });
        console.log(`Active users before update: ${activeUsersBefore.length}`);

        // 2. Find a user to update (or create one if needed, but let's try finding first)
        const user = await prisma.user.findFirst();
        if (!user) {
            console.log('No users found in DB to test.');
            return;
        }
        console.log(`Testing with user ID: ${user.id} (${user.email})`);

        // 3. Update lastLogin to NOW
        const now = new Date();
        console.log('Updating lastLogin to:', now.toISOString());
        await prisma.user.update({
            where: { id: user.id },
            data: { lastLogin: now }
        });

        // 4. Check count again
        const activeUsersAfter = await prisma.user.findMany({
            where: { lastLogin: { gte: fiveMinutesAgo } } // Re-calculate 5 mins ago is effectively same for this short script
        });
        console.log(`Active users after update: ${activeUsersAfter.length}`);

        if (activeUsersAfter.length > activeUsersBefore.length || activeUsersAfter.length > 0) {
            console.log('SUCCESS: Active user count updated correctly.');
        } else {
            console.log('FAILURE: Active user count did not capture the user.');
        }

    } catch (error) {
        console.error('Debug error:', error);
    }
}

debugActiveUsers();
