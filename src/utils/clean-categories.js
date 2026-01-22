const prisma = require('../config/prisma');

async function cleanCategories() {
    try {
        console.log('Cleaning up "Others" from categories...');
        const result = await prisma.category.deleteMany({
            where: {
                name: "Others"
            }
        });
        console.log(`Deleted ${result.count} entries of "Others".`);
    } catch (error) {
        if (error.code === 'P2025') {
            console.log('"Others" category not found or already deleted.');
        } else {
            console.error('Error cleaning categories:', error);
        }
    } finally {
        await prisma.$disconnect();
    }
}

cleanCategories();
