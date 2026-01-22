const prisma = require('../config/prisma');

async function checkCategories() {
    try {
        const count = await prisma.category.count();
        console.log(`Total categories: ${count}`);
        if (count === 0) {
            console.log('No categories found.');
        } else {
            const categories = await prisma.category.findMany({ take: 5 });
            console.log('Sample categories:', categories);
        }
    } catch (error) {
        console.error('Error checking categories:', error);
    } finally {
        await prisma.$disconnect();
    }
}

checkCategories();
