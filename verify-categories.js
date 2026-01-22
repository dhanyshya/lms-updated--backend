const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verifyCategories() {
    console.log('Verifying Category table...\n');

    const categories = await prisma.category.findMany({
        orderBy: { id: 'asc' }
    });

    console.log(`Total categories found: ${categories.length}\n`);
    console.log('Categories:');
    categories.forEach((category) => {
        console.log(`  ID: ${category.id}, Name: ${category.name}`);
    });

    await prisma.$disconnect();
}

verifyCategories()
    .catch((e) => {
        console.error('Error:', e);
        process.exit(1);
    });
