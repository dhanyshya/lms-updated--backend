const prisma = require('../config/prisma');

const categories = [
    "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6",
    "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12",
    "Aspirant"
];

async function seedCategories() {
    try {
        console.log('Seeding categories...');
        for (const name of categories) {
            await prisma.category.upsert({
                where: { name },
                update: {},
                create: { name },
            });
            console.log(`Seeded: ${name}`);
        }
        console.log('Categories seeded successfully.');
    } catch (error) {
        console.error('Error seeding categories:', error);
    } finally {
        await prisma.$disconnect();
    }
}

seedCategories();
