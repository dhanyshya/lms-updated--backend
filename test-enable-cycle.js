const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

function log(msg) {
    console.log(msg);
    fs.appendFileSync('test-output.txt', msg + '\n');
}

const prisma = new PrismaClient();
const BASE_URL = 'http://localhost:5000';

// Helper for fetch wrapper
async function post(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
}

async function testEnableCycle() {
    fs.writeFileSync('test-output.txt', ''); // Clear file
    const email = 'cycle_test@example.com';
    const password = 'password123';

    log('--- Starting Re-enable Cycle Test (Corrected Route) ---');

    try {
        // 1. Setup User
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.upsert({
            where: { email },
            update: {
                isActive: true,
                isVerified: true,
                password: hashedPassword
            },
            create: {
                email,
                name: 'Cycle Test User',
                password: hashedPassword,
                role: 'student',
                isActive: true, // Start Active
                isVerified: true
            }
        });
        log(`1. User created/reset (Active): ${user.id} - ${user.email}`);

        // 2. Test Login (Should Success)
        let loginRes = await post(`${BASE_URL}/auth/login`, { email, password });
        if (loginRes.status === 200) {
            log('2. Initial Login: SUCCESS');
        } else {
            log(`2. Initial Login: FAILED ${loginRes.status} ${JSON.stringify(loginRes.data)}`);
            return;
        }

        // 3. Disable User (Simulate Admin Action)
        // Corrected route: /users/status
        const toggleRes = await post(`${BASE_URL}/users/status`, {
            userId: user.id,
            isActive: false,
            reason: 'Testing Disable'
        });

        if (toggleRes.status === 200) {
            log('3. User Disabled via API');
        } else {
            log(`3. Disable Failed ${toggleRes.status} ${JSON.stringify(toggleRes.data)}`);
            return;
        }

        // 4. Test Login (Should Fail with 403)
        loginRes = await post(`${BASE_URL}/auth/login`, { email, password });
        if (loginRes.status === 403) {
            log('4. Disabled Login: BLOCKED (EXPECTED)');
        } else {
            log(`4. Disabled Login: FAILED WITH WRONG STATUS ${loginRes.status} ${JSON.stringify(loginRes.data)}`);
        }

        // 5. Enable User (Simulate Admin Action)
        // Corrected route: /users/status
        const enableRes = await post(`${BASE_URL}/users/status`, {
            userId: user.id,
            isActive: true,
            reason: 'Testing Enable'
        });

        if (enableRes.status === 200) {
            log('5. User Enabled via API');
        } else {
            log(`5. Enable Failed ${enableRes.status} ${JSON.stringify(enableRes.data)}`);
            return;
        }

        // Verify DB State directly
        const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
        log(`   [DB Check] isActive: ${dbUser.isActive}`);

        // 6. Test Login (Should Success)
        loginRes = await post(`${BASE_URL}/auth/login`, { email, password });
        if (loginRes.status === 200) {
            log('6. Re-enabled Login: SUCCESS');
        } else {
            log(`6. Re-enabled Login: FAILED ${loginRes.status} ${JSON.stringify(loginRes.data)}`);
        }

    } catch (error) {
        log(`Test Error: ${error}`);
    } finally {
        await prisma.$disconnect();
    }
}

testEnableCycle();
