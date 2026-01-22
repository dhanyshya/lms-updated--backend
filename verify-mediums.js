const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verifyMediums() {
    console.log('Verifying Medium table...\n');

    // Get all mediums with their state information
    const mediums = await prisma.$queryRaw`
        SELECT m.id, m.name as medium_name, s.name as state_name
        FROM medium m
        JOIN state s ON m.state_id = s.id
        ORDER BY s.name, m.name ASC
    `;

    console.log(`Total mediums found: ${mediums.length}\n`);

    // Group by state
    const groupedByState = {};
    mediums.forEach((medium) => {
        if (!groupedByState[medium.state_name]) {
            groupedByState[medium.state_name] = [];
        }
        groupedByState[medium.state_name].push(medium.medium_name);
    });

    console.log('Mediums by State:');
    for (const [state, mediumList] of Object.entries(groupedByState)) {
        console.log(`\n${state}:`);
        mediumList.forEach(medium => {
            console.log(`  - ${medium}`);
        });
    }

    await prisma.$disconnect();
}

verifyMediums()
    .catch((e) => {
        console.error('Error:', e);
        process.exit(1);
    });
