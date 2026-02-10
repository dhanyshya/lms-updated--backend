const prisma = require('./prismaClient');

async function main() {
    const count = await prisma.term.count();
    console.log(`Total Terms: ${count}`);

    const nullBoardsWithState = await prisma.term.findMany({
        where: {
            board: null,
            state: { not: null }
        }
    });

    console.log(`Terms with state but NULL board: ${nullBoardsWithState.length}`);

    const stateBoardCount = await prisma.term.count({
        where: { board: 'STATEBOARD' }
    });
    console.log(`Terms with 'STATEBOARD': ${stateBoardCount}`);

    // Sample check
    const samples = await prisma.term.findMany({
        where: { board: 'STATEBOARD' },
        take: 5
    });
    console.log('\nSamples with STATEBOARD:');
    console.table(samples.map(s => ({
        term: s.termName,
        class: s.category,
        board: s.board,
        state: s.state
    })));
}

main().finally(() => prisma.$disconnect());
