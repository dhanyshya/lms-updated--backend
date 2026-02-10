const prisma = require('./prismaClient');

async function main() {
    const count = await prisma.term.count();
    console.log(`Total Terms in Database: ${count}`);

    const samples = await prisma.term.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' }
    });

    console.log('\nLast 10 Terms Created:');
    console.table(samples.map(s => ({
        term: s.termName,
        class: s.category,
        board: s.board,
        state: s.state
    })));

    // Check specific cases
    const tnTerms = await prisma.term.findMany({
        where: { state: 'Tamil Nadu', category: 'Class 1' }
    });
    console.log('\nTamil Nadu Class 1 Terms:');
    console.table(tnTerms.map(s => s.termName));

    const cbseTerms = await prisma.term.findMany({
        where: { board: 'CBSE', category: 'Class 9' }
    });
    console.log('\nCBSE Class 9 Terms:');
    console.table(cbseTerms.map(s => s.termName));
}

main().finally(() => prisma.$disconnect());
