const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkData() {
    console.log('Checking Exam and Stream data...\n');

    try {
        const exams = await prisma.$queryRaw`SELECT * FROM "Exam"`;
        console.log(`Exams found (${exams.length}):`);
        exams.forEach(e => console.log(` - ${e.name}`));

        const streams = await prisma.$queryRaw`SELECT * FROM "Stream"`;
        console.log(`\nStreams found (${streams.length}):`);
        streams.forEach(s => console.log(` - ${s.name}`));

    } catch (e) {
        console.error('Error querying data:', e);
    } finally {
        await prisma.$disconnect();
    }
}

checkData();
