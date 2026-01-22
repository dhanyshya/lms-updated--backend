const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verifyStates() {
    console.log('Verifying State table...\n');

    // Get all states with their board information
    const states = await prisma.$queryRaw`
        SELECT s.id, s.name, s.board_id, b.name as board_name
        FROM state s
        JOIN "Board" b ON s.board_id = b.id
        ORDER BY s.id ASC
    `;

    console.log(`Total states found: ${states.length}\n`);
    console.log('States:');
    states.forEach((state) => {
        console.log(`  ID: ${state.id}, Name: ${state.name}, Board: ${state.board_name}`);
    });

    await prisma.$disconnect();
}

verifyStates()
    .catch((e) => {
        console.error('Error:', e);
        process.exit(1);
    });
