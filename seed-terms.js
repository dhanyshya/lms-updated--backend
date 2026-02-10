const prisma = require('./prismaClient');

async function main() {
    const classes = [
        'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
        'Class 6', 'Class 7', 'Class 8', 'Class 9'
    ];

    const boards = ['CBSE', 'ICSE', 'IGCSE'];
    const states_2_terms = ['Andhra Pradesh', 'Maharashtra', 'Karnataka', 'Rajasthan', 'Madhya Pradesh'];
    const states_3_terms = ['Tamil Nadu', 'Kerala'];

    let createdCount = 0;
    let updatedCount = 0;

    for (const className of classes) {
        console.log(`Processing ${className}...`);

        // Add for Boards (TERM 1, TERM 2)
        for (const board of boards) {
            for (const termName of ['TERM 1', 'TERM 2']) {
                await upsertTerm(termName, className, board, null);
            }
        }

        // Add for States with 2 terms (BOARD set to STATEBOARD)
        for (const state of states_2_terms) {
            for (const termName of ['TERM 1', 'TERM 2']) {
                await upsertTerm(termName, className, 'STATEBOARD', state);
            }
        }

        // Add for States with 3 terms (Tamil Nadu, Kerala) (BOARD set to STATEBOARD)
        for (const state of states_3_terms) {
            for (const termName of ['TERM 1', 'TERM 2', 'TERM 3']) {
                await upsertTerm(termName, className, 'STATEBOARD', state);
            }
        }
    }

    async function upsertTerm(termName, category, board, state) {
        try {
            // Use findFirst instead of findUnique because unique constraint with NULLs is tricky in Prisma findUnique
            const existing = await prisma.term.findFirst({
                where: {
                    termName: termName,
                    category: category,
                    board: board || null,
                    state: state || null
                }
            });

            if (existing) {
                // Just update updatedAt if it already exists
                await prisma.term.update({
                    where: { id: existing.id },
                    data: { updatedAt: new Date() }
                });
                updatedCount++;
            } else {
                await prisma.term.create({
                    data: {
                        termName,
                        category,
                        board: board || null,
                        state: state || null
                    }
                });
                createdCount++;
            }
        } catch (error) {
            console.error(`Error upserting term ${termName} for ${category} / ${board || state || 'Global'}:`, error);
        }
    }

    console.log(`\nSeed completed!`);
    console.log(`Total Terms Created: ${createdCount}`);
    console.log(`Total Terms Updated: ${updatedCount}`);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
