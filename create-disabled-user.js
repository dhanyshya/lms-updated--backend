const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function createDisabledUser() {
    const email = 'disabled_test@example.com';
    const password = 'password123';
    const hashedPassword = await bcrypt.hash(password, 10);

    try {
        const user = await prisma.user.upsert({
            where: { email },
            update: {
                isActive: false, // Ensure disabled
                isVerified: true,
                password: hashedPassword
            },
            create: {
                email,
                name: 'Disabled Test User',
                password: hashedPassword,
                role: 'student',
                isActive: false, // Create as disabled
                isVerified: true
            }
        });
        console.log('Disabled User Created/Updated:', user.email);
    } catch (e) {
        console.error('Error creating user:', e);
    } finally {
        await prisma.$disconnect();
    }
}

createDisabledUser();
