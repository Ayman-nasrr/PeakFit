require('dotenv').config();
const { pool, pingDatabase } = require('../src/db');

async function main() {
  try {
    await pingDatabase();
    const [rows] = await pool.execute(
      'SELECT DB_NAME() AS database_name, SYSTEM_USER AS server_login, USER_NAME() AS database_user'
    );
    console.log('SQL Server connection successful.');
    console.table(rows);
  } catch (error) {
    console.error('SQL Server connection failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
