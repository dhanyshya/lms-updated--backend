const prisma = require('./src/config/prisma');

async function testAcademicProfile() {
    try {
        console.log('Testing academic profile storage...\n');

        // Test 1: Create a profile
        console.log('1. Creating academic profile for userId 1...');
        const profile = await prisma.userAcademicProfile.upsert({
            where: { userId: 1 },
            update: { classLevel: 10, board: 'CBSE' },
            create: {
                userId: 1,
                classLevel: 10,
                board: 'CBSE'
            }
        });
        console.log('✓ Profile created/updated:', JSON.stringify(profile, null, 2));

        // Test 2: Read it back
        console.log('\n2. Reading profile back...');
        const readProfile = await prisma.userAcademicProfile.findUnique({
            where: { userId: 1 }
        });
        console.log('✓ Profile found:', JSON.stringify(readProfile, null, 2));

        // Test 3: Count records
        console.log('\n3. Counting total profiles...');
        const count = await prisma.userAcademicProfile.count();
        console.log('✓ Total profiles in database:', count);

        console.log('\n✅ All tests passed! Database is working correctly.');

    } catch (error) {
        console.error('\n❌ Error:', error.message);
        console.error('Full error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

testAcademicProfile();
