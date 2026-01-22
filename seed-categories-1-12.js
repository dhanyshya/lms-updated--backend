const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting seed...');

    // 1. Create Categories "Class 1" to "Class 12"
    const classes = [];
    for (let i = 1; i <= 12; i++) {
        classes.push(`Class ${i}`);
    }

    console.log('Upserting categories...');
    const categoryRecords = [];
    for (const className of classes) {
        // Upsert ensures we don't create duplicates if run multiple times
        const category = await prisma.category.upsert({
            where: { name: className },
            update: {},
            create: { name: className },
        });
        categoryRecords.push(category);
        console.log(`- Ensured category: ${category.name} (ID: ${category.id})`);
    }

    // 2. Fetch all Boards
    console.log('Fetching boards...');
    const boards = await prisma.board.findMany();
    console.log(`Found ${boards.length} boards.`);

    if (boards.length === 0) {
        console.log('No boards found. Please insure boards exist first.');
    }

    // 3. Connect Categories to Boards
    for (const board of boards) {
        console.log(`Connecting categories to Board: ${board.name} (ID: ${board.id})...`);

        // We can use 'set' to overwrite existing relations or 'connect' to add new ones.
        // The user said "connect... don't make more rows", implying linking existing rows.
        // connect: [...] will fail if already connected? No, prisma ignores existing connections usually or handles it.
        // However, to be safe and ensure EXACTLY 1-12 are linked (and maybe others remain? or just these?),
        // I will use 'connect'.

        // Prepare connection objects
        const categoryConnect = categoryRecords.map(c => ({ id: c.id }));

        await prisma.board.update({
            where: { id: board.id },
            data: {
                categories: {
                    connect: categoryConnect
                }
            }
        });
    }

    console.log('Seeding completed successfully.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
