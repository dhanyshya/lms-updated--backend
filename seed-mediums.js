const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seedMediums() {
    console.log('Seeding mediums for each state...\n');

    // Define mediums for each state
    const stateMediums = {
        'Tamil Nadu': ['Tamil', 'English'],
        'Andhra Pradesh': ['Telugu', 'English'],
        'Maharashtra': ['Marathi', 'English', 'Hindi', 'Urdu'],
        'Rajasthan': ['Hindi', 'English'],
        'Kerala': ['Malayalam', 'English'],
        'Karnataka': ['Kannada', 'English'],
        'Madhya Pradesh': ['Hindi', 'English']
    };

    for (const [stateName, mediums] of Object.entries(stateMediums)) {
        // Get the state ID
        const state = await prisma.$queryRaw`
            SELECT id FROM state WHERE name = ${stateName}
        `;

        if (!state || state.length === 0) {
            console.log(`⚠ State not found: ${stateName}`);
            continue;
        }

        const stateId = state[0].id;
        console.log(`Processing ${stateName} (ID: ${stateId}):`);

        // Insert mediums for this state
        for (const mediumName of mediums) {
            await prisma.$executeRaw`
                INSERT INTO medium (name, state_id, "createdAt")
                VALUES (${mediumName}, ${stateId}, NOW())
                ON CONFLICT DO NOTHING
            `;
            console.log(`  ✓ ${mediumName}`);
        }
    }

    console.log('\nMedium seeding completed successfully!');
    await prisma.$disconnect();
}

seedMediums()
    .catch((e) => {
        console.error('Error:', e);
        process.exit(1);
    });
