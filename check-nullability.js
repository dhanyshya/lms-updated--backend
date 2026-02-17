const { Pool } = require('pg');
require('dotenv').config();

async function main() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });

    try {
        const res = await pool.query(`
      SELECT column_name, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'term';
    `);
        console.log('Columns and Nullability:');
        res.rows.forEach(row => {
            console.log(`${row.column_name}: ${row.is_nullable}`);
        });
    } catch (err) {
        console.error(err);
    } finally {
        await pool.end();
    }
}

main();
