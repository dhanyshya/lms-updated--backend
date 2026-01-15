const prisma = require('./src/config/prisma');

async function checkSchema() {
    try {
        // Check if table exists
        const result = await prisma.$queryRaw`
            SELECT column_name, data_type, is_nullable 
            FROM information_schema.columns 
            WHERE table_name = 'user_academic_profile' 
            ORDER BY ordinal_position;
        `;

        console.log('Table Schema:');
        console.log(JSON.stringify(result, null, 2));

        // Try to create a record with minimal data
        console.log('\nTrying to create academic profile with only userId and classLevel...');

        const profile = await prisma.userAcademicProfile.create({
            data: {
                userId: 999, // Use a test user ID
                classLevel: 5
                // All other fields should be optional
            }
        });

        console.log('✅ Success! Profile created:', profile);

        // Clean up
        await prisma.userAcademicProfile.delete({
            where: { id: profile.id }
        });
        console.log('✅ Test record cleaned up');

    } catch (error) {
        console.error('❌ Error:', error.message);
        if (error.meta) {
            console.error('Meta:', error.meta);
        }
    } finally {
        await prisma.$disconnect();
    }
}

checkSchema();
