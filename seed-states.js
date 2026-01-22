const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seedStates() {
    console.log('Seeding states directly using raw SQL...\n');

    // First, get the STATEBOARD id
    const stateBoard = await prisma.board.findUnique({
        where: { name: 'STATEBOARD' }
    });

    if (!stateBoard) {
        console.error('STATEBOARD not found!');
        await prisma.$disconnect();
        return;
    }

    console.log(`Found STATEBOARD with ID: ${stateBoard.id}\n`);

    const states = [
        'Tamil Nadu',
        'Andhra Pradesh',
        'Maharashtra',
        'Rajasthan',
        'Kerala',
        'Karnataka',
        'Madhya Pradesh'
    ];

    for (const stateName of states) {
        // Use raw SQL to insert or update states
        await prisma.$executeRaw`
            INSERT INTO state (name, board_id, "createdAt")
            VALUES (${stateName}, ${stateBoard.id}, NOW())
            ON CONFLICT (name) DO NOTHING
        `;
        console.log(`Inserted/Skipped state: ${stateName}`);
    }

    console.log('\nState seeding completed successfully!');
    await prisma.$disconnect();
}

seedStates()
    .catch((e) => {
        console.error('Error:', e);
        process.exit(1);
    });
