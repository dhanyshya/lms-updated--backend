const axios = require('axios');

async function testDisabledLogin() {
    const loginUrl = 'http://localhost:5000/auth/login';
    // Use an email that you know is disabled or create a test one manually if needed.
    // For this test, I'll try to log in with a user and print the response.
    // You should manually disable this user in the DB or Admin panel first if you want to verify the block.

    // Replace with a known user credentials
    const email = 'teststudent@example.com';
    const password = 'password123';

    console.log(`Attempting login for ${email}...`);

    try {
        const response = await axios.post(loginUrl, {
            email,
            password
        });
        console.log('Login Success (Unexpected if disabled):', response.data);
    } catch (error) {
        if (error.response) {
            console.log('Login Failed as expected:', error.response.status, error.response.data);
        } else {
            console.error('Error:', error.message);
        }
    }
}

testDisabledLogin();
