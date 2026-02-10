const prisma = require('./prismaClient');

async function main() {
    console.log('Searching for terms with null board and non-null state...');

    const termsToUpdate = await prisma.term.findMany({
        where: {
            board: null,
            state: { not: null }
        }
    });

    console.log(`Found ${termsToUpdate.length} terms to update.`);

    let updatedCount = 0;
    for (const term of termsToUpdate) {
        try {
            await prisma.term.update({
                where: { id: term.id },
                data: { board: 'STATEBOARD' }
            });
            updatedCount++;
        } catch (error) {
            console.error(`Error updating term ID ${term.id}:`, error.message);
        }
    }

    console.log(`Successfully updated ${updatedCount} terms to 'STATEBOARD'.`);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
