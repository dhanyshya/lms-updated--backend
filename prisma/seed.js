const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    const email = 'abazeem17@gmail.com';
    const password = 'azeem18';
    const hashedPassword = await bcrypt.hash(password, 10);

    const admin = await prisma.user.upsert({
        where: { email: email },
        update: {}, // No updates if exists, just ensure it's there. 
        create: {
            email: email,
            name: 'Super Admin',
            password: hashedPassword,
            role: 'admin',
            isVerified: true,
            isActive: true,
        },
    });

    console.log({ admin });
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
