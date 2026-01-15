const prisma = require('./src/config/prisma');

async function debugStudentCount() {
    console.log('--- Debugging Student Count ---');
    try {
        // 1. Get raw roles to check casing
        const users = await prisma.user.findMany({
            select: { role: true, email: true }
        });
        console.log('Found users:', users);

        // 2. Count 'student'
        const countLower = await prisma.user.count({ where: { role: 'student' } });
        console.log(`Count (role='student'): ${countLower}`);

        // 3. Count 'Student'
        const countCapital = await prisma.user.count({ where: { role: 'Student' } });
        console.log(`Count (role='Student'): ${countCapital}`);

    } catch (error) {
        console.error('Debug error:', error);
    }
}

debugStudentCount();
