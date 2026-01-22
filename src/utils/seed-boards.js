const prisma = require('../config/prisma');

const boards = ["CBSE", "ICSE", "IGCSE", "State Board"];

async function seedBoards() {
    try {
        console.log('Seeding boards...');
        for (const name of boards) {
            await prisma.board.upsert({
                where: { name },
                update: {},
                create: { name },
            });
        }
        console.log('Boards seeded successfully.');
    } catch (error) {
        console.error('Error seeding boards:', error);
    } finally {
        await prisma.$disconnect();
    }
}

seedBoards();
