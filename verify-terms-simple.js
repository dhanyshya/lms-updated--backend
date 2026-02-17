const prisma = require('./prismaClient');

async function main() {
    const count = await prisma.term.count();
    console.log(`Total Terms in Database: ${count}`);

    // Check Tamil Nadu Class 1 (Should have 3 terms)
    const tnTerms = await prisma.term.findMany({
        where: { state: 'Tamil Nadu', category: 'Class 1' },
        orderBy: { termName: 'asc' }
    });
    console.log('\nTamil Nadu Class 1 Terms:', tnTerms.map(s => s.termName));

    // Check CBSE Class 9 (Should have 2 terms)
    const cbseTerms = await prisma.term.findMany({
        where: { board: 'CBSE', category: 'Class 9' },
        orderBy: { termName: 'asc' }
    });
    console.log('\nCBSE Class 9 Terms:', cbseTerms.map(s => s.termName));

    // Check Maharashtra Class 5 (Should have 2 terms)
    const mahaTerms = await prisma.term.findMany({
        where: { state: 'Maharashtra', category: 'Class 5' },
        orderBy: { termName: 'asc' }
    });
    console.log('\nMaharashtra Class 5 Terms:', mahaTerms.map(s => s.termName));
}

main().finally(() => prisma.$disconnect());
