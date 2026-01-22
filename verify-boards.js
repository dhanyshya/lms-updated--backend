const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verifyBoards() {
    console.log('Verifying Board table...\n');

    const boards = await prisma.board.findMany({
        orderBy: { id: 'asc' }
    });

    console.log(`Total boards found: ${boards.length}\n`);
    console.log('Boards:');
    boards.forEach((board) => {
        console.log(`  ID: ${board.id}, Name: ${board.name}`);
    });

    await prisma.$disconnect();
}

verifyBoards()
    .catch((e) => {
        console.error('Error:', e);
        process.exit(1);
    });
