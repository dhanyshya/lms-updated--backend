
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    try {
        await prisma.$connect();
        console.log('Successfully connected to the database');

        // Check if Term table exists and has new columns
        try {
            // We can't easily check columns via Prisma Client without querying, 
            // but we can try to create/find with the new fields to see if it throws.
            // Or just inspect the error message if it fails.

            // Let's try to inspect the definition using raw query if possible, or just rely on the fact that 
            // if we can query it, the schema is likely synced (Prisma client validation).

            console.log('Term table exists. Checking relations...');

            // Attempt a raw query to check for column existence (Postgres specific)
            const columns = await prisma.$queryRaw`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'term';
      `;
            console.log('Term columns:', columns.map(c => c.column_name));
            const hasTermName = columns.some(c => c.column_name === 'term_name');
            const hasCategoryName = columns.some(c => c.column_name === 'category_name');
            const hasStateName = columns.some(c => c.column_name === 'state_name');
            const hasBoardName = columns.some(c => c.column_name === 'board_name');
            console.log(`Term table has term_name: ${hasTermName}, category_name: ${hasCategoryName}, state_name: ${hasStateName}, board_name: ${hasBoardName}`);

            const profileColumns = await prisma.$queryRaw`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'user_academic_profile';
      `;
            console.log('UserAcademicProfile columns:', profileColumns.map(c => c.column_name));
            const hasProfileTerm = profileColumns.some(c => c.column_name === 'term_name');
            console.log(`UserAcademicProfile has term_name: ${hasProfileTerm}`);

            const syllabusColumns = await prisma.$queryRaw`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = 'subject_syllabus';
      `;
            const hasSyllabusTerm = syllabusColumns.some(c => c.column_name === 'term_name');
            console.log(`SubjectSyllabus has term_name: ${hasSyllabusTerm}`);

        } catch (e) {
            console.log('Term table queries failed:', e.message);
        }
    } catch (e) {
        console.error('Error connecting to database:', e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
