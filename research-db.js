const prisma = require('./prismaClient');

async function main() {
    const boards = await prisma.board.findMany();
    const states = await prisma.state.findMany();
    const categories = await prisma.category.findMany();

    console.log('--- BOARDS ---');
    console.log(boards.map(b => b.name));

    console.log('\n--- STATES ---');
    console.log(states.map(s => s.name));

    console.log('\n--- CATEGORIES ---');
    console.log(categories.map(c => c.name));
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
