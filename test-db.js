const { Client } = require('pg');
require('dotenv').config();

async function testConnection() {
    console.log('Testing connection to:', process.env.DATABASE_URL.replace(/:[^:@]+@/, ':****@'));

    const client = new Client({
        connectionString: process.env.DATABASE_URL,
    });

    try {
        await client.connect();
        console.log('SUCCESS: Connected to the database successfully!');
        const res = await client.query('SELECT NOW()');
        console.log('Query Result:', res.rows[0]);
        await client.end();
    } catch (err) {
        console.error('FAILURE: Could not connect to the database.');
        console.error('Error details:', err.message);
        console.error('Error Code:', err.code);

        if (err.message.includes('ETIMEDOUT')) {
            console.log('\nTip: This looks like a network timeout. Check if port 5432 is open or if your IP is allowlisted in Neon.');
        } else if (err.message.includes('channel_binding')) {
            console.log('\nTip: Try removing "channel_binding=require" from your connection string in .env');
        }
    }
}

testConnection();
