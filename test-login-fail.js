const fetch = require('node-fetch');

// API Base URL
const API_URL = 'http://localhost:5000';

async function testDisabledLogin() {
    console.log('--- Starting Disabled Login Test ---');

    // 1. Define User Credentials
    const email = 'disable_test_v2@example.com';
    const password = 'password123';

    // 2. Cleanup (if exists) & Create User
    // Not strictly needed if we assume standard flow, but let's try to login anyway.
    // Actually, let's Register a fresh user to be sure.

    console.log('1. Registering new user...');
    try {
        const regRes = await fetch(`${API_URL}/auth/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email, password, name: 'Disable Test User', phone: '9998887776'
            })
        });
        const regData = await regRes.json();
        console.log('   Register Status:', regRes.status, regData.message);

        let userId;

        if (regData.userId) {
            userId = regData.userId;
        } else {
            // Try check user to get ID if already exists
            // Or just login to get ID
            const loginRes = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const loginData = await loginRes.json();
            if (loginData.user) {
                userId = loginData.user.id;
                console.log('   User already existed, ID:', userId);
            }
        }

        if (!userId) {
            console.error('   FAILED to get User ID. Aborting.');
            return;
        }

        // 3. Enable & Verify (Baseline)
        console.log('2. Ensuring User is ENABLED...');
        await fetch(`${API_URL}/users/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, isActive: true })
        });

        // Login Check 1
        console.log('3. Testing Login (Should SUCCEED)...');
        const login1 = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (login1.status !== 200) {
            console.error('   Login FAILED when Enabled. Details:', await login1.json());
        } else {
            console.log('   Login SUCCESS.');
        }

        // 4. DISABLE USER
        console.log('4. Disabling User...');
        const disableRes = await fetch(`${API_URL}/users/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, isActive: false })
        });
        console.log('   Disable Response:', disableRes.status, await disableRes.json());

        // 5. TEST DISABLED LOGIN (CRITICAL STEP)
        console.log('5. Testing Login (Should FAIL)...');
        const login2 = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const login2Data = await login2.json();
        console.log('   Status Code:', login2.status);
        console.log('   Response Body:', login2Data);

        if (login2.status === 403) {
            console.log('   SUCCESS: Login was BLOCKED with 403.');
        } else if (login2.status === 200) {
            console.error('   CRITICAL FAIL: Login SUCCEEDED despite user being disabled!');
        } else {
            console.log('   Unknown Result:', login2.status);
        }

    } catch (err) {
        console.error('Test Error:', err);
    }
}

testDisabledLogin();
